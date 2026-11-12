/**
 * Invoke guard — SECURITY CODE, keep it in this one file.
 *
 * MIRRORS `@talqui-chat/plugin-sdk` 0.4.0 (`src/runtime/TalquiPlugin.ts`, `buildAuthenticate`) and
 * `@talqui-chat/plugin-mcp-server` 0.7.0 (`src/auth/invokeTokenAuth.middleware.ts`), both on top of
 * `@talqui-chat/auth` 0.8.0 (`/express`, the `audience` policy): same rule order, same log names.
 * It is a hand-kept copy because those packages are not on the public npm registry. Review it on
 * every release of either package that touches those files, and bump the versions above.
 *
 * It protects the two surfaces Talqui invokes on this plugin, each with its own callers:
 *
 *   POST /.talqui/:kind/:id/execute   Talqui Workflows (service) and the Talqui chatbot (plugin)
 *   POST /mcp                         the Talqui AI agent / copilot and the public MCP gateway (plugins)
 *
 * Both only accept a short "plugin invoke" token issued for THIS plugin. The token is opaque, so it is
 * checked by asking the Talqui auth service (RFC 7662 introspection, authenticated as this plugin's own
 * OAuth client). The auth service answers `active: true` to this plugin alone.
 *
 * Rules, in order. The first one that fails ends the request; nothing is accepted by default:
 *
 *   1. the plugin is registered (own URN carries the owner tenant, AUTH_* set)   else 403
 *   2. `Authorization` is present                                                else 401
 *   3. it is `Bearer tq_at_…` (legacy `Plugin` credentials are never accepted)   else 401
 *   4. introspection answers 200 with `active: true`                              else 401
 *      (an active answer is reused for up to 60 s, never past the token's `exp`)
 *      (auth unreachable or failing: 503 / 502, still refused)
 *   5. caller: `kind` + `sub` in the surface's allowlist (exact match)           else 403  CapabilityCallerRejected
 *   6. `aud` is exactly this plugin's URN                                        else 403  CapabilityAudienceRejected
 *   7. token `tenantID` = the URN's owner tenant = every `tenantID` of the body  else 403  CapabilityTenantRejected
 *      (capability: the body `tenantID`, required; MCP: `arguments.tenantID` of each `tools/call`, if any)
 *
 * `POST /mcp` answers every refusal above as a JSON-RPC 401 with `WWW-Authenticate: Bearer`, as the
 * reference does, and logs `McpAuthRejected` for rules 2 to 4 and `McpInvokeAuthorized` on success.
 *
 * Never log the token, the Authorization header or a raw axios error from here.
 */
import axios, { AxiosError } from 'axios';
import { NextFunction, Request, Response } from 'express';

import {
  BadGatewayError,
  ForbiddenError,
  InvalidTokenError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '@/@application/errors/errors';
import { clientBasicAuthorization, hasEnv } from '@/@infra/adapters/talquiAuthorization';
import { authDisabled } from '@/utils/authOptOut';
import { createIdentityCache } from '@/utils/identityCache';
import { IInvokeCaller } from './@types/plugin.types';

/**
 * The same allowlist the Talqui auth service applies when it issues an invoke token (exact match).
 * A new platform caller, or a new major of the chatbot, must be added here by hand.
 */
const CAPABILITY_CALLERS = { service: ['urn:talqui:workflows'], plugin: ['urn:talqui:chatbot:2'] };
/** The AI agent and the copilot (agents), and the public MCP gateway (services-ai). No service callers. */
const MCP_CALLERS = { service: [] as string[], plugin: ['urn:talqui:agents:0', 'urn:talqui:services-ai:0'] };

const INTROSPECTION_TIMEOUT_MS = 3000;

/**
 * Active introspection answers, for 60 s at most and never past the token's `exp`. Only the identity
 * is cached: rules 5 to 7 run on every request. Refusals and errors are never cached.
 * ponytail: per-process cache, so a token revoked at the auth service stays valid here for up to 60 s.
 */
const identities = createIdentityCache<Record<string, unknown>>();

const forbidden = () => new ForbiddenError({ message: 'The caller may not invoke capabilities.' });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `urn:talqui:<slug>:<major>:<ownerTenantID>` → the owner tenant (lowercase); `null` for any other shape. */
export const ownerTenantOf = (urn: string | undefined): string | null => {
  const parts = (urn || '').split(':');
  return parts.length === 5 && parts[0] === 'urn' && parts[1] === 'talqui' && UUID.test(parts[4])
    ? parts[4].toLowerCase()
    : null;
};

async function introspect(token: string): Promise<Record<string, unknown>> {
  try {
    const { data } = await axios.post<Record<string, unknown>>(
      `${process.env.AUTH_URL}/api/auth/oauth2/introspect`,
      new URLSearchParams({ token, token_type_hint: 'access_token' }).toString(),
      {
        timeout: INTROSPECTION_TIMEOUT_MS,
        headers: { Authorization: clientBasicAuthorization(), 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );
    return data && typeof data === 'object' ? data : {};
  } catch (error) {
    // Refused either way; the status only tells the caller whether a retry makes sense.
    const status = (error as AxiosError).response?.status;
    console.error('[talqui] CapabilityIntrospectionFailed', { status: status ?? null });
    if (status && status >= 500) throw new BadGatewayError({ message: 'The Talqui auth service failed.' });
    throw new ServiceUnavailableError({ message: 'The Talqui auth service could not validate the token.' });
  }
}

/**
 * The one implementation of the rules in the header. `tenantIDs` are the tenant ids found in the
 * request body; each must be the owner tenant. Throws 401 / 403 / 502 / 503.
 */
async function authenticate(
  authorization: string | undefined,
  callers: { service: string[]; plugin: string[] },
  tenantIDs: unknown[]
): Promise<IInvokeCaller> {
  const pluginURN = process.env.PLUGIN_URN;
  const ownerTenantID = ownerTenantOf(pluginURN);

  // 1. Not a registered custom plugin: nobody can hold a token for it.
  if (!pluginURN || !ownerTenantID || !hasEnv('AUTH_URL') || !hasEnv('AUTH_CLIENT_ID') || !hasEnv('AUTH_CLIENT_SECRET')) {
    console.warn('[talqui] CapabilityCallerRejected', { callerURN: null, reason: 'plugin not registered' });
    throw forbidden();
  }

  // 2. and 3.
  if (!authorization) throw new UnauthorizedError();
  const token = /^Bearer (tq_at_\S+)$/.exec(authorization)?.[1];
  if (!token) throw new InvalidTokenError({ message: 'Invoke token is invalid or expired.' });

  // 4. Anything other than an explicit `active: true` is not authenticated.
  let identity = identities.get(token);
  if (!identity) {
    identity = await introspect(token);
    if (identity.active !== true) throw new InvalidTokenError({ message: 'Invoke token is invalid or expired.' });
    identities.set(token, identity, identity.exp);
  }

  // 5.
  const { kind, sub, aud, tenantID } = identity;
  const callerURN = typeof sub === 'string' ? sub : null;
  const allowed = !!callerURN && (kind === 'service' || kind === 'plugin') && callers[kind].includes(callerURN);
  if (!allowed) {
    console.warn('[talqui] CapabilityCallerRejected', { callerURN });
    throw forbidden();
  }

  // 6. A string, exactly ours: an array or a missing `aud` fails.
  if (aud !== pluginURN) {
    console.warn('[talqui] CapabilityAudienceRejected', { callerURN });
    throw forbidden();
  }

  // 7.
  const foreign = tenantIDs.find((id) => String(id).toLowerCase() !== ownerTenantID);
  if (tenantID !== ownerTenantID || foreign !== undefined) {
    console.warn('[talqui] CapabilityTenantRejected', {
      tenantID: typeof foreign === 'string' ? foreign : null,
      tokenTenantID: typeof tenantID === 'string' ? tenantID : null,
    });
    throw forbidden();
  }

  return { kind: kind as IInvokeCaller['kind'], sub: callerURN as string, aud: pluginURN, tenantID: ownerTenantID };
}

/** Caller of a capability invoke. `body` is the parsed JSON body; its `tenantID` is required. */
export const authenticateInvoke = (authorization: string | undefined, body: unknown): Promise<IInvokeCaller> =>
  authenticate(authorization, CAPABILITY_CALLERS, [(body as { tenantID?: unknown } | undefined)?.tenantID ?? null]);

/** Every `tenantID` the JSON-RPC message(s) call a tool with. */
const toolTenantIDs = (body: unknown): unknown[] =>
  (Array.isArray(body) ? body : [body])
    .map((message) => (message as { params?: { arguments?: { tenantID?: unknown } } })?.params?.arguments?.tenantID)
    .filter((tenantID) => tenantID !== undefined);

/**
 * Express middleware for `POST /mcp`. Closed by default: an unregistered plugin answers 401. The only
 * opt-out is `MCP_AUTH_DISABLED="true"`, for local development, validated at boot (`assertAuthOptOuts`).
 */
export const requireMcpInvoke = async (req: Request, res: Response, next: NextFunction) => {
  // OPTIONS must stay open for the CORS preflight, and GET is a 405, not a 401.
  if (req.method !== 'POST') return next();
  if (authDisabled('MCP_AUTH_DISABLED')) return next();

  try {
    const caller = await authenticate(req.headers.authorization, MCP_CALLERS, toolTenantIDs(req.body));
    console.log('[talqui] McpInvokeAuthorized', { callerURN: caller.sub, aud: caller.aud, tenantID: caller.tenantID });
    return next();
  } catch (error) {
    // Rules 5 to 7 (and 1) already logged why; the rest is a token that did not resolve.
    const statusCode = (error as { statusCode?: number })?.statusCode ?? null;
    if (statusCode !== 403) {
      const scheme = /^(\S+)\s/.exec(req.headers.authorization ?? '')?.[1] ?? null;
      console.warn('[talqui] McpAuthRejected', { scheme, statusCode });
    }
    res
      .status(401)
      .set('WWW-Authenticate', 'Bearer realm="talqui-plugin"')
      .json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized' }, id: null });
  }
};

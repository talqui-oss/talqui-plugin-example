/**
 * Operator authentication for the routes the sidebar widget calls.
 *
 * The Talqui Web App opens the widget iframe with the operator's token in the `p-token` query
 * parameter, and the widget sends it back here as `Authorization: Bearer <p-token>`. This API cannot
 * verify that token by itself, so it asks the Talqui core API who it belongs to (`GET /whoami`) and
 * then requires an operator of a tenant that uses this plugin: the owner tenant of a self-registered
 * plugin (the last segment of `PLUGIN_URN`), or any connected tenant of a legacy plugin.
 *
 * Anything else is refused: no header or an unregistered plugin (401), a token the core API does not
 * accept, a non-operator identity, or an operator of another tenant (403). Closed by default; the
 * only opt-out is `WIDGET_AUTH_DISABLED`, for local development.
 */
import axios from 'axios';
import { NextFunction, Request, Response } from 'express';

import { ForbiddenError, UnauthorizedError } from '@/@application/errors/errors';
import { hasPlatformCredential } from '@/@infra/adapters/talquiAuthorization';
import Plugin from '@/@infra/plugin-controller';
import { ownerTenantOf } from '@/@infra/plugin/invoke-guard';
import { authDisabled } from '@/utils/authOptOut';
import { createIdentityCache } from '@/utils/identityCache';

/**
 * Operator identities `/whoami` answered, for 60 s. Only the identity is cached: the tenant check
 * runs on every request. Refusals and errors are never cached.
 * ponytail: per-process cache, so an operator whose token was revoked or who left the tenant keeps
 * access here for up to 60 s.
 */
const identities = createIdentityCache<Record<string, unknown>>();

export const requireOperator = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    // Explicit local-development opt-out, validated at boot (see `assertAuthOptOuts`).
    if (authDisabled('WIDGET_AUTH_DISABLED')) return next();

    // Not registered: there is no tenant to check against, so nobody gets in.
    if (!hasPlatformCredential()) throw new UnauthorizedError();

    const authorization = req.headers.authorization;
    if (!authorization) throw new UnauthorizedError();

    let identity = identities.get(authorization);
    if (!identity) {
      identity = await axios
        .get(`${process.env.REST_API_ADDRESS}/whoami`, { headers: { Authorization: authorization }, timeout: 15000 })
        .then(({ data }) => data?.data)
        .catch(() => null); // never log this error: it carries the operator token
      // Only an operator identity is worth keeping; anything else is refused below and asked again.
      if (typeof identity?.operatorID === 'string' && Array.isArray(identity.operatorTenantIDs)) {
        identities.set(authorization, identity, identity.exp);
      }
    }

    const tenantIDs: unknown = identity?.operatorTenantIDs;
    if (typeof identity?.operatorID !== 'string' || !Array.isArray(tenantIDs)) throw new ForbiddenError();

    const ownerTenantID = ownerTenantOf(process.env.PLUGIN_URN);
    const ofThisPlugin = ownerTenantID
      ? tenantIDs.includes(ownerTenantID)
      : tenantIDs.some((tenantID) => !!Plugin.getConnection({ tenantID: String(tenantID) }));
    // Talqui staff (`superuser`) belong to no tenant and pass, as they do on the platform itself.
    const isSuperuser = Array.isArray(identity.operatorRoles) && identity.operatorRoles.includes('superuser');
    if (!ofThisPlugin && !isSuperuser) throw new ForbiddenError();

    (req as unknown as { context: Record<string, unknown> }).context.operator = {
      operatorID: identity.operatorID,
      operatorEmail: typeof identity.operatorEmail === 'string' ? identity.operatorEmail : null,
    };
    next();
  } catch (error) {
    next(error);
  }
};

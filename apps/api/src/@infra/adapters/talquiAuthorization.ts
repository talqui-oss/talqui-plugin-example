/**
 * Talqui Authorization
 *
 * Layer: Infrastructure (Adapter)
 *
 * The one credential this plugin sends to the Talqui platform (core REST API and RTM socket):
 *
 * - a self-registered plugin (the block the "Create plugin" screen shows: `PLUGIN_ID`, `PLUGIN_URN`,
 *   `AUTH_URL`, `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET`) sends `Bearer <access token>`, an OAuth
 *   `client_credentials` token asked to `${AUTH_URL}/api/auth/oauth2/token` with HTTP Basic;
 * - a legacy plugin (credentials handed over by Talqui, `PLUGIN_TOKEN` set) keeps sending
 *   `Plugin base64(PLUGIN_ID:PLUGIN_TOKEN)`.
 *
 * The access token is opaque and lives 1 hour. It is cached in memory, renewed 5 minutes before it
 * expires, and concurrent callers share one request. Neither the token nor the secret is ever logged,
 * and no raw axios error leaves this file.
 */
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';

const RENEW_BEFORE_MS = 5 * 60 * 1000;
const TOKEN_TIMEOUT_MS = 5000;

export const hasEnv = (name: string): boolean => !!process.env[name];

/** HTTP Basic of this plugin's OAuth client; also used to introspect inbound invoke tokens. */
export const clientBasicAuthorization = (): string =>
  `Basic ${Buffer.from(`${process.env.AUTH_CLIENT_ID}:${process.env.AUTH_CLIENT_SECRET}`, 'utf8').toString('base64')}`;

/** What the registration (or, for a legacy plugin, Talqui) hands out. */
const CREDENTIAL_ENV = ['PLUGIN_ID', 'PLUGIN_URN', 'PLUGIN_TOKEN', 'AUTH_URL', 'AUTH_CLIENT_ID', 'AUTH_CLIENT_SECRET'];
const CLIENT_ENV = ['PLUGIN_ID', 'PLUGIN_URN', 'AUTH_URL', 'AUTH_CLIENT_ID', 'AUTH_CLIENT_SECRET'];
const LEGACY_ENV = ['PLUGIN_ID', 'PLUGIN_TOKEN'];
const ADDRESS_ENV = ['REST_API_ADDRESS', 'RTM_API_ADDRESS'];

/** Legacy plugins only: the `Plugin` scheme is used if and only if `PLUGIN_TOKEN` is set. */
const usesLegacyToken = (): boolean => hasEnv('PLUGIN_TOKEN');

/**
 * `false` before the registration: no credential is set, so the API only serves the discovery manifest
 * (the registration reads it) and opens no connection to Talqui. Throws on a partial set, which is
 * always a mistake (e.g. `PLUGIN_ID` pasted without the `AUTH_*` lines).
 */
export const hasPlatformCredential = (): boolean => {
  if (!CREDENTIAL_ENV.some(hasEnv)) return false;
  const missing = [...(usesLegacyToken() ? LEGACY_ENV : CLIENT_ENV), ...ADDRESS_ENV].filter((name) => !hasEnv(name));
  if (missing.length) {
    throw new Error(
      `Incomplete Talqui credentials, missing: ${missing.join(', ')}. ` +
        'Paste the whole block the "Create plugin" screen shows (PLUGIN_ID, PLUGIN_URN, AUTH_URL, AUTH_CLIENT_ID, AUTH_CLIENT_SECRET) ' +
        'and keep REST_API_ADDRESS and RTM_API_ADDRESS set, or leave every credential empty to run unregistered.'
    );
  }
  return true;
};

let cached: { token: string; expiresAt: number } | null = null;
let inFlight: Promise<string> | null = null;

async function requestToken(): Promise<string> {
  const startedAt = Date.now();
  try {
    const { data } = await axios.post<{ access_token?: string; expires_in?: number }>(
      `${process.env.AUTH_URL}/api/auth/oauth2/token`,
      'grant_type=client_credentials',
      {
        timeout: TOKEN_TIMEOUT_MS,
        headers: { Authorization: clientBasicAuthorization(), 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );
    if (!data?.access_token || !data.expires_in) throw new Error('no access_token in the answer');
    cached = { token: data.access_token, expiresAt: startedAt + data.expires_in * 1000 };
    console.log('[talqui] TokenIssued', { expiresInSeconds: data.expires_in });
    return cached.token;
  } catch (error) {
    // A new error on purpose: the axios one carries the Basic header (the client secret).
    const status = (error as AxiosError).response?.status;
    throw new Error(`Talqui token request failed (${status ? `status ${status}` : (error as Error).message})`);
  }
}

/** The current access token: cached, renewed before it expires, one request for concurrent callers. */
export async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (cached && now < cached.expiresAt - RENEW_BEFORE_MS) return cached.token;

  inFlight ??= requestToken().finally(() => {
    inFlight = null;
  });
  try {
    return await inFlight;
  } catch (error) {
    // An early renewal failed but the cached token is still valid: keep using it.
    if (cached && now < cached.expiresAt) {
      console.warn('[talqui] TokenRenewFailed', { message: (error as Error).message });
      return cached.token;
    }
    throw error;
  }
}

/** Drops the cached token (the platform answered 401): the next call asks for a new one. */
export const clearAccessToken = (): void => {
  cached = null;
};

/** `Authorization` for the core REST API and the RTM socket handshake. */
export async function talquiAuthorization(): Promise<string> {
  if (usesLegacyToken()) {
    return `Plugin ${Buffer.from(`${process.env.PLUGIN_ID}:${process.env.PLUGIN_TOKEN}`, 'utf8').toString('base64')}`;
  }
  return `Bearer ${await getAccessToken()}`;
}

type IRetriableConfig = InternalAxiosRequestConfig & { talquiAuthRetried?: boolean };

/**
 * Takes the credential out of a failed call before it is thrown, so that even a careless
 * `console.error(error)` cannot leak it: the `Authorization` header of the request config, and the
 * `request` object (it holds the raw header block), which stays readable but is no longer enumerated.
 */
const withoutCredential = (error: AxiosError): AxiosError => {
  error.config?.headers?.delete?.('Authorization');
  for (const holder of [error, error.response]) {
    if (holder?.request) Object.defineProperty(holder, 'request', { enumerable: false });
  }
  return error;
};

/**
 * Sets `Authorization` on every request of `client` and, on a 401 answered to a `Bearer` token, drops
 * the cached token and repeats the call once with a fresh one. A second 401 is a real error.
 */
export function withTalquiAuthorization(client: AxiosInstance): AxiosInstance {
  client.interceptors.request.use(async (config) => {
    config.headers.set('Authorization', await talquiAuthorization());
    return config;
  });

  client.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config as IRetriableConfig | undefined;
    const sentBearer = String(config?.headers?.get('Authorization') ?? '').startsWith('Bearer ');
    if (error.response?.status !== 401 || !config || !sentBearer || config.talquiAuthRetried) {
      throw withoutCredential(error);
    }
    clearAccessToken();
    config.talquiAuthRetried = true;
    return client.request(config);
  });

  return client;
}

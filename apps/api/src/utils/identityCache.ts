/**
 * Small in-memory cache for identities resolved from a token (invoke-token introspection, operator
 * `/whoami`). Keyed by the SHA-256 of the token, never the token itself. Callers store POSITIVE
 * answers only and must re-run every authorization check on the cached identity: this caches who the
 * token is, not whether the request is allowed.
 *
 * Ceiling: per process, no cross-instance invalidation. A revoked token keeps resolving for up to
 * TTL_MS (60 s) on an instance that has it cached.
 */
import { createHash } from 'crypto';

const TTL_MS = 60_000;
const MAX_ENTRIES = 1000;

export const createIdentityCache = <T>() => {
  const entries = new Map<string, { value: T; expiresAt: number }>();
  const keyOf = (token: string): string => createHash('sha256').update(token).digest('hex');

  return {
    get(token: string): T | undefined {
      const key = keyOf(token);
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (Date.now() >= entry.expiresAt) {
        entries.delete(key);
        return undefined;
      }
      return entry.value;
    },

    /** `exp`: the token's own expiry in seconds since epoch, when known; the entry never outlives it. */
    set(token: string, value: T, exp?: unknown): void {
      const now = Date.now();
      const expiresAt = Math.min(now + TTL_MS, typeof exp === 'number' ? exp * 1000 : Infinity);
      if (expiresAt <= now) return;
      const key = keyOf(token);
      entries.delete(key); // re-insert so the Map order stays oldest-first
      if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value as string);
      entries.set(key, { value, expiresAt });
    },
  };
};

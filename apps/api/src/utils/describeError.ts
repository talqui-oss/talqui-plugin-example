/**
 * The only shape an error may take in a log line.
 *
 * Never log a raw error: an axios error carries the request config (the
 * `Authorization` header, and for the token request the client secret), and a
 * socket error may carry the handshake. Name, message, HTTP status and stack
 * are enough to debug and hold no credential.
 */
export const describeError = (error: unknown): Record<string, unknown> => {
  const err = (error ?? {}) as {
    name?: string;
    message?: string;
    stack?: string;
    status?: number;
    response?: { status?: number };
  };
  const status = err.response?.status ?? err.status;
  return {
    name: err.name ?? typeof error,
    message: err.message ?? String(error),
    ...(typeof status === 'number' ? { status } : {}),
    ...(err.stack ? { stack: err.stack } : {}),
  };
};

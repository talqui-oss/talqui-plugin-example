/**
 * Shared HTTP types for controllers, route adapters, health checks
 * and the error middleware. Kept colocated under src/server/ so the
 * plugin has zero dependency on internal Talqui packages.
 */

export interface IHttpRequest<TContext = Record<string, unknown>> {
  method?: string;
  body?: Record<string, unknown>;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
  headers?: Record<string, unknown>;
  context?: TContext;
}

export interface IHttpResponse<RESPONSE> {
  statusCode: number;
  body: RESPONSE;
}

export interface IHttpRequestWithContext<TContext = Record<string, unknown>> extends IHttpRequest<TContext> {
  context: TContext;
}

export abstract class IController<RESPONSE> {
  abstract handle(request: IHttpRequest): Promise<IHttpResponse<RESPONSE>>;
}

export interface IHealthCheck {
  name: string;
  check: () => Promise<boolean>;
}

export interface IHealthEndpointConfig {
  checks: IHealthCheck[];
}

export interface ISerializedError {
  statusCode: number;
  error: string;
  error_code: number;
  message: string;
  fields?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export interface ICatchErrorDeps {
  catchError: (error: Error | unknown) => ISerializedError;
  isDomainError: (error: unknown) => boolean;
}

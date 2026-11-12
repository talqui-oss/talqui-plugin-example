/**
 * Error Definitions
 *
 * Layer: Application (Errors)
 *
 * Hierarchical error system organized into 3 main categories:
 *
 * 1. AccessError (401, 403)
 *    Authentication and authorization errors. The request reached the server
 *    but was blocked before processing because the user isn't authenticated
 *    or lacks the necessary permissions.
 *
 * 2. ValidationError (400, 404, 409, 422)
 *    Client-side errors. The user has permission but the data sent is invalid,
 *    incomplete, or violates business rules. This is the most common category.
 *
 * 3. InfrastructureError (500, 502, 503, 504)
 *    Server-side failures. The client did everything correctly, but the server
 *    failed to fulfill the request due to bugs, unavailable services, or timeouts.
 *
 * Error code ranges:
 * - 1000-1099: Generic errors (shared across plugins)
 * - 1100+: Domain-specific errors (IceCreamShop plugin)
 * - 5xxx: Infrastructure errors
 */
import { ZodError } from 'zod';

import {
  AccessError,
  ValidationError,
  InfrastructureError,
  isDomainError,
  CategoryErrorProps,
  ISerializedError,
} from './base';

export { AccessError, ValidationError, InfrastructureError, isDomainError, CategoryErrorProps, ISerializedError };

// ============================================
// ACCESS ERRORS (401, 403)
// ============================================
// 401 - User is not authenticated (missing/invalid/expired token)
export class UnauthorizedError extends AccessError {
  public readonly errorCode = 1003;
  public readonly statusCode = 401;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'You are not authorized to perform this request.');
  }
}

// 401 - The provided token is invalid or expired
export class InvalidTokenError extends AccessError {
  public readonly errorCode = 1028;
  public readonly statusCode = 401;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Connection token is invalid or expired.');
  }
}

// 403 - User is authenticated but lacks permission for this resource
export class ForbiddenError extends AccessError {
  public readonly errorCode = 1004;
  public readonly statusCode = 403;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'You do not have access to this resource.');
  }
}

// ============================================
// VALIDATION ERRORS (400, 404, 409, 422)
// ============================================
// 400 - Generic request validation failed (malformed data)
export class RequestValidationError extends ValidationError {
  public readonly errorCode = 1002;
  public readonly statusCode = 400;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Invalid request data.');
  }

  static fromZodError(zodError: ZodError): RequestValidationError {
    const error = new RequestValidationError({ message: 'Validation failed.' });
    error.fields = zodError.issues.map((issue) => ({
      field: issue.path.join('.'),
      received: 'received' in issue ? String(issue.received) : issue.code,
      allowed:
        ('options' in issue && Array.isArray(issue.options) ? issue.options.join(', ') : null) ||
        ('expected' in issue ? String(issue.expected) : null) ||
        ('validation' in issue ? String(issue.validation) : 'valid value'),
    }));
    return error;
  }
}

// 400 - Missing required tenant ID in request
export class MissingTenantIDError extends ValidationError {
  public readonly errorCode = 1001;
  public readonly statusCode = 400;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'tenantID is required.');
  }
}

// 400 - Plugin connection settings are invalid or incomplete
export class InvalidPluginConnectionSettingsError extends ValidationError {
  public readonly errorCode = 1057;
  public readonly statusCode = 400;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'The plugin connection settings are not valid.');
  }
}

// 400 - Invalid or unsupported provider specified
export class InvalidProviderError extends ValidationError {
  public readonly errorCode = 1103;
  public readonly statusCode = 400;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Invalid or unsupported provider.');
  }
}

// 400 - Order creation failed due to invalid data
export class OrderCreateFailedError extends ValidationError {
  public readonly errorCode = 1102;
  public readonly statusCode = 400;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Failed to create order.');
  }
}

// 400 - Order items string does not parse to valid flavorID/scoops pairs
export class InvalidOrderItemsError extends ValidationError {
  public readonly errorCode = 1105;
  public readonly statusCode = 400;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'items must be a "flavorID: scoops" list, one pair per line, e.g. "flavor-vanilla: 2".');
  }
}

// 404 - Requested flavor does not exist
export class FlavorNotFoundError extends ValidationError {
  public readonly errorCode = 1100;
  public readonly statusCode = 404;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Flavor not found.');
  }
}

// 404 - Requested stock item does not exist
export class StockNotFoundError extends ValidationError {
  public readonly errorCode = 1101;
  public readonly statusCode = 404;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Stock item not found.');
  }
}

// 404 - Talqui invoked a chatbot block / workflow step (or a version of it) this plugin does not serve
export class CapabilityNotFoundError extends ValidationError {
  public readonly errorCode = 1106;
  public readonly statusCode = 404;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Capability not found.');
  }
}

// 404 - Plugin connection does not exist for this tenant
export class PluginConnectionNotFoundError extends ValidationError {
  public readonly errorCode = 1054;
  public readonly statusCode = 404;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Plugin connection not found.');
  }
}

// 422 - Tenant exists but is not connected to this plugin
export class TenantNotConnectedError extends ValidationError {
  public readonly errorCode = 1000;
  public readonly statusCode = 422;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'This tenant is not connected to the plugin.');
  }
}

// ============================================
// INFRASTRUCTURE ERRORS (500, 502, 503, 504)
// ============================================
// 500 - Unexpected internal server error
export class InternalServerError extends InfrastructureError {
  public readonly errorCode = 5000;
  public readonly statusCode = 500;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'An unexpected internal error occurred.');
  }
}

// 500 - Unknown error (catch-all for unhandled exceptions)
export class UnknownError extends InfrastructureError {
  public readonly errorCode = 5999;
  public readonly statusCode = 500;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'For some unknown reason your request has not succeeded.');
  }
}

// 500 - Provider healthcheck failed
export class HealthcheckFailedError extends InfrastructureError {
  public readonly errorCode = 1104;
  public readonly statusCode = 500;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Provider healthcheck failed.');
  }
}

// 500 - Required configuration/environment variable is missing
export class MissingConfigurationError extends InfrastructureError {
  public readonly errorCode = 5001;
  public readonly statusCode = 500;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Required configuration is missing.');
  }
}

// 502 - External service returned an invalid response
export class BadGatewayError extends InfrastructureError {
  public readonly errorCode = 5002;
  public readonly statusCode = 502;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'External service returned an invalid response.');
  }
}

// 503 - Service temporarily unavailable (maintenance/overload)
export class ServiceUnavailableError extends InfrastructureError {
  public readonly errorCode = 5003;
  public readonly statusCode = 503;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'Service is temporarily unavailable.');
  }
}

// 504 - External service timeout
export class GatewayTimeoutError extends InfrastructureError {
  public readonly errorCode = 5004;
  public readonly statusCode = 504;

  constructor({ message }: CategoryErrorProps = {}) {
    super(message || 'External service request timed out.');
  }
}

// ============================================
// Error Handling Utilities
// ============================================
/**
 * Catches and serializes any error into a standardized API response format.
 *
 * Priority:
 * 1. ZodError → RequestValidationError
 * 2. Domain errors (Access/Validation/Infrastructure) → serialize()
 * 3. Unknown errors → UnknownError
 */
export function catchError(error: Error | unknown): ISerializedError {
  if (error instanceof ZodError) {
    return RequestValidationError.fromZodError(error).serialize();
  }

  if (isDomainError(error)) {
    return error.serialize();
  }

  if (error instanceof Error) {
    console.warn('[errors] UnhandledError', {
      name: error.name,
      message: error.message,
      stack: error.stack,
    });
  } else {
    console.warn('[errors] UnhandledError', { error });
  }

  return new UnknownError().serialize();
}

export default {
  catchError,
  isDomainError,
};

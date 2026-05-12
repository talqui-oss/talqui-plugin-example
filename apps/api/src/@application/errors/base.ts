/**
 * Base error classes for the plugin's hierarchical error system.
 *
 * Three top-level categories:
 *  - AccessError         (401, 403) — auth/authorization
 *  - ValidationError     (400, 404, 409, 422) — bad/invalid client input
 *  - InfrastructureError (500, 502, 503, 504) — server-side failures
 *
 * Domain-specific errors should extend one of these three classes,
 * declaring their own `errorCode` and `statusCode`.
 */

export interface CategoryErrorProps {
  message?: string;
}

export interface ISerializedError {
  statusCode: number;
  error: string;
  error_code: number;
  message: string;
  fields?: { field: string; received: string; allowed: string }[];
}

export abstract class AccessError extends Error {
  public abstract readonly errorCode: number;
  public abstract readonly statusCode: number;

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  serialize(): ISerializedError {
    return {
      statusCode: this.statusCode,
      error: this.name,
      error_code: this.errorCode,
      message: this.message,
    };
  }
}

export abstract class ValidationError extends Error {
  public abstract readonly errorCode: number;
  public abstract readonly statusCode: number;
  public fields?: { field: string; received: string; allowed: string }[];

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  serialize(): ISerializedError {
    const result: ISerializedError = {
      statusCode: this.statusCode,
      error: this.name,
      error_code: this.errorCode,
      message: this.message,
    };

    if (this.fields?.length) {
      result.fields = this.fields;
    }

    return result;
  }
}

export abstract class InfrastructureError extends Error {
  public abstract readonly errorCode: number;
  public abstract readonly statusCode: number;

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  serialize(): ISerializedError {
    return {
      statusCode: this.statusCode,
      error: this.name,
      error_code: this.errorCode,
      message: this.message,
    };
  }
}

export function isDomainError(error: unknown): error is AccessError | ValidationError | InfrastructureError {
  return error instanceof AccessError || error instanceof ValidationError || error instanceof InfrastructureError;
}

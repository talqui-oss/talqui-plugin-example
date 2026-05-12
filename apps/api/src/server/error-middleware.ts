import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';

import { ICatchErrorDeps, ISerializedError } from './types';

export const createCatchErrorMiddleware = (deps: ICatchErrorDeps): ErrorRequestHandler => {
  return (err: Error, _req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!err) {
        next();
        return;
      }

      const serializedError: ISerializedError = deps.catchError(err);

      if (deps.isDomainError(err)) {
        if (serializedError.statusCode >= 500) {
          console.error('[server] CatchError', { err, handledError: serializedError });
        } else {
          console.warn('[server] CatchError', { err: err.name, handledError: serializedError });
        }
      } else {
        console.error('[server] CatchError', { err, handledError: serializedError });
      }

      res.status(serializedError.statusCode).json({ errors: [serializedError] });
    } catch (error) {
      console.error('[server] CatchErrorMiddlewareFailed', { error });
      res.status(503).json({
        errors: [
          {
            statusCode: 503,
            error: 'ServiceUnavailableError',
            error_code: 5003,
            message: 'Error handling failed.',
          },
        ],
      });
    }
  };
};

export const notFoundHandler = (_req: Request, res: Response): void => {
  res.status(404).json({});
};

export const contextInjection = (req: Request, _res: Response, next: NextFunction): void => {
  (req as unknown as Record<string, unknown>).context = {};
  next();
};

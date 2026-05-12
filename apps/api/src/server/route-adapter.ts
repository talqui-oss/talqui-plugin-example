import { Request, Response, NextFunction } from 'express';

import { IController } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const adaptRoute = (controller: IController<any>) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const httpResponse = await controller.handle({
        method: req.method,
        body: req.body,
        params: req.params,
        query: req.query,
        headers: req.headers,
        context: ((req as unknown as Record<string, unknown>).context as Record<string, unknown>) || {},
      });

      res.status(httpResponse.statusCode).json(httpResponse.body);
    } catch (error) {
      next(error);
    }
  };
};

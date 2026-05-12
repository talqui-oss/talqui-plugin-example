import { Router, Request, Response } from 'express';

import { IHealthEndpointConfig } from './types';

export const buildHealthEndpoints = (config?: IHealthEndpointConfig): Router => {
  const router = Router({ mergeParams: true });

  router.get('/', (_req: Request, res: Response) => {
    return res.status(200).json({ result: 'PONG - Heartbeat received' });
  });

  router.get(['/readiness', '/healthz'], (_req: Request, res: Response) => {
    return res.status(200).json({
      message: 'Here is current state of instance',
      data: { status: 'ok' },
    });
  });

  router.get(['/healthcheck', '/liveness'], async (_req: Request, res: Response) => {
    try {
      const checks = config?.checks ?? [];

      if (checks.length === 0) {
        return res.status(200).json({ message: 'No health checks configured' });
      }

      const results = await Promise.all(
        checks.map(async (hc) => {
          try {
            const healthy = await hc.check();
            return { name: hc.name, healthy };
          } catch {
            return { name: hc.name, healthy: false };
          }
        })
      );

      const allHealthy = results.every((r) => r.healthy);
      const statusMessage = results.map((r) => `${r.name}: ${r.healthy}`).join(' | ');

      if (!allHealthy) {
        throw new Error(statusMessage);
      }

      return res.status(200).json({ message: statusMessage });
    } catch (error) {
      return res.status(500).json({ message: (error as Error).message });
    }
  });

  return router;
};

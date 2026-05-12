/**
 * Healthcheck Routes — mounts the healthcheck endpoint under /v1/healthcheck.
 */
import { Router } from 'express';
import { adaptRoute } from '@/server/route-adapter';
import { HealthcheckController } from '@/@infra/controllers/healthcheck/Healthcheck.controller';

export const buildHealthcheckRoutes = () => {
  const router = Router({ mergeParams: true });

  router.get('/', adaptRoute(new HealthcheckController()));

  return router;
};

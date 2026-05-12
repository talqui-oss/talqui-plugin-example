/**
 * Flavors Routes — mounts flavor endpoints under /v1/flavors.
 */
import { Router } from 'express';
import { adaptRoute } from '@/server/route-adapter';
import { FlavorSearchController } from '@/@infra/controllers/flavors/FlavorSearch.controller';
import { FlavorReadController } from '@/@infra/controllers/flavors/FlavorRead.controller';

export const buildFlavorsRoutes = () => {
  const router = Router({ mergeParams: true });

  router.post('/search', adaptRoute(new FlavorSearchController()));
  router.post('/read', adaptRoute(new FlavorReadController()));

  return router;
};

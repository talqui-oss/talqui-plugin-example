/**
 * Main Routes Index
 *
 * Defines the root Express router and mounts every domain router under `/v1`.
 * Health/readiness/liveness endpoints are handled by `src/server/health.ts`
 * (mounted by the HTTP server factory before this router runs).
 *
 * To add a new domain:
 *
 *   1. Create `src/@infra/http/express/routes/<your-domain>/index.ts` that
 *      exports `build<YourDomain>Routes()` returning an Express Router.
 *   2. Import and `v1Router.use('/<your-domain>', build<YourDomain>Routes())`
 *      here.
 *   3. When you need breaking changes, create a parallel `v2Router` and keep
 *      `/v1` available for as long as Talqui or your customers depend on it.
 */
import { Router } from 'express';

import { buildFlavorsRoutes } from '@/@infra/http/express/routes/flavors';
import { buildStockRoutes } from '@/@infra/http/express/routes/stock';
import { buildOrdersRoutes } from '@/@infra/http/express/routes/orders';
import { buildHealthcheckRoutes } from '@/@infra/http/express/routes/healthcheck';
import { requireOperator } from '@/@infra/http/express/middlewares/operator-auth.middleware';

export const buildRoutes = () => {
  const rootRouter = Router({ mergeParams: true });
  const v1Router = Router({ mergeParams: true });
  rootRouter.use('/v1', v1Router);

  // Called by the sidebar widget: only an operator of a tenant that uses this plugin gets in.
  v1Router.use('/flavors', requireOperator, buildFlavorsRoutes());
  v1Router.use('/stock', requireOperator, buildStockRoutes());
  v1Router.use('/orders', requireOperator, buildOrdersRoutes());
  // Who the widget is talking as (the operator resolved from the `p-token`).
  v1Router.get('/me', requireOperator, (req, res) => {
    res.json({ operator: (req as unknown as { context: { operator?: unknown } }).context.operator ?? null });
  });
  v1Router.use('/healthcheck', buildHealthcheckRoutes());

  return rootRouter;
};

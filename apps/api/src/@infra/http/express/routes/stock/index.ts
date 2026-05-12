/**
 * Stock Routes — mounts stock endpoints under /v1/stock.
 */
import { Router } from 'express';
import { adaptRoute } from '@/server/route-adapter';
import { StockListController } from '@/@infra/controllers/stock/StockList.controller';

export const buildStockRoutes = () => {
  const router = Router({ mergeParams: true });

  router.post('/list', adaptRoute(new StockListController()));

  return router;
};

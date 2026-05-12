/**
 * Orders Routes — mounts order endpoints under /v1/orders.
 */
import { Router } from 'express';
import { adaptRoute } from '@/server/route-adapter';
import { OrderCreateController } from '@/@infra/controllers/orders/OrderCreate.controller';

export const buildOrdersRoutes = () => {
  const router = Router({ mergeParams: true });

  router.post('/create', adaptRoute(new OrderCreateController()));

  return router;
};

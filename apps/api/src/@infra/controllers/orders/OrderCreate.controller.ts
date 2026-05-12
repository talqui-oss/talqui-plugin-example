/**
 * OrderCreate Controller
 *
 * Creates a new order through the configured provider.
 */
import { z } from 'zod';

import { OrderCreateUseCase } from '@/@application/usecases/orders/OrderCreate.usecase';
import { IController, IHttpRequest, IHttpResponse } from '@/server/types';
import { responseOk } from '@/server/responses';
import { IOrderCreateResponse } from '@/@infra/controllers/orders/@types/OrderCreate.types';
import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';

export const orderCreateSchema = z.object({
  customerName: z.string().min(1),
  items: z
    .array(
      z.object({
        flavorID: z.string(),
        scoops: z.number().min(1).max(10),
      })
    )
    .min(1),
});

export class OrderCreateController implements IController<IOrderCreateResponse> {
  async handle(request: IHttpRequest): Promise<IHttpResponse<IOrderCreateResponse>> {
    const body = orderCreateSchema.parse({
      ...request.params,
      ...request.body,
    });

    const iceCreamStock = IceCreamStockServiceFactory.create();

    const useCase = new OrderCreateUseCase(iceCreamStock);
    const order = await useCase.execute({
      customerName: body.customerName,
      items: body.items,
    });

    return responseOk<IOrderCreateResponse>({ order });
  }
}

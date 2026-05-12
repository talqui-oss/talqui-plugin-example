/**
 * StockList Controller
 *
 * Lists stock items, optionally filtered by flavor.
 */
import { z } from 'zod';

import { StockListUseCase } from '@/@application/usecases/stock/StockList.usecase';
import { IController, IHttpRequest, IHttpResponse } from '@/server/types';
import { responseOk } from '@/server/responses';
import { IStockListResponse } from '@/@infra/controllers/stock/@types/StockList.types';
import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';

export const stockListSchema = z.object({
  flavorID: z.string().optional(),
  limit: z.coerce.number().min(1).max(200).optional(),
});

export class StockListController implements IController<IStockListResponse> {
  async handle(request: IHttpRequest): Promise<IHttpResponse<IStockListResponse>> {
    const body = stockListSchema.parse({
      ...request.params,
      ...request.body,
    });

    const iceCreamStock = IceCreamStockServiceFactory.create();

    const useCase = new StockListUseCase(iceCreamStock);
    const stockItems = await useCase.execute({
      flavorID: body.flavorID,
      limit: body.limit,
    });

    return responseOk<IStockListResponse>({ stockItems });
  }
}

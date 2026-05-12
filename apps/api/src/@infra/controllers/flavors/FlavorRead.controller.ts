/**
 * FlavorRead Controller
 *
 * Reads a single flavor by ID from the configured provider.
 */
import { z } from 'zod';

import { FlavorReadUseCase } from '@/@application/usecases/flavors/FlavorRead.usecase';
import { IController, IHttpRequest, IHttpResponse } from '@/server/types';
import { responseOk } from '@/server/responses';
import { IFlavorReadResponse } from '@/@infra/controllers/flavors/@types/FlavorRead.types';
import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';

export const flavorReadSchema = z.object({
  flavorID: z.string(),
});

export class FlavorReadController implements IController<IFlavorReadResponse> {
  async handle(request: IHttpRequest): Promise<IHttpResponse<IFlavorReadResponse>> {
    const body = flavorReadSchema.parse({
      ...request.params,
      ...request.body,
    });

    const iceCreamStock = IceCreamStockServiceFactory.create();

    const useCase = new FlavorReadUseCase(iceCreamStock);
    const flavor = await useCase.execute({
      flavorID: body.flavorID,
    });

    return responseOk({ flavor });
  }
}

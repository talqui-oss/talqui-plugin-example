/**
 * FlavorSearch Controller
 *
 * REFERENCE CONTROLLER. Use the shape of this file as the template for every
 * other HTTP controller in your plugin:
 *
 *   1. Declare a Zod schema for the inputs the controller accepts.
 *   2. Implement `IController<TResponse>` and put validation inside `handle`.
 *   3. Build the service via the factory, run the use case, return a
 *      `responseOk(...)` (or `responseCreated(...)` for 201).
 *
 * Keep controllers thin: validate, build, run, return. Business rules belong
 * in the use case, and external integrations belong in the adapter/service.
 *
 * Errors thrown from anywhere downstream propagate to `catchError` and are
 * serialized into the standard `{ errors: [...] }` JSON envelope.
 */
import { z } from 'zod';

import { FlavorSearchUseCase } from '@/@application/usecases/flavors/FlavorSearch.usecase';
import { IController, IHttpRequest, IHttpResponse } from '@/server/types';
import { responseOk } from '@/server/responses';
import { IFlavorSearchResponse } from '@/@infra/controllers/flavors/@types/FlavorSearch.types';
import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';

export const flavorSearchSchema = z.object({
  field: z.enum(['name', 'category']),
  value: z.string(),
  limit: z.coerce.number().min(1).max(200).optional(),
});

export class FlavorSearchController implements IController<IFlavorSearchResponse> {
  async handle(request: IHttpRequest): Promise<IHttpResponse<IFlavorSearchResponse>> {
    const body = flavorSearchSchema.parse({
      ...request.params,
      ...request.body,
    });

    const iceCreamStock = IceCreamStockServiceFactory.create();

    const useCase = new FlavorSearchUseCase(iceCreamStock);
    const flavors = await useCase.execute({
      field: body.field,
      value: body.value,
      limit: body.limit,
    });

    return responseOk<IFlavorSearchResponse>({ flavors });
  }
}

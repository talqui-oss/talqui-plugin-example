/**
 * Healthcheck Controller
 *
 * Checks if the configured provider is healthy.
 */
import { HealthcheckUseCase } from '@/@application/usecases/healthcheck/Healthcheck.usecase';
import { IController, IHttpRequest, IHttpResponse } from '@/server/types';
import { responseOk } from '@/server/responses';
import { IHealthcheckResponse } from '@/@infra/controllers/healthcheck/@types/Healthcheck.types';
import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';

export class HealthcheckController implements IController<IHealthcheckResponse> {
  async handle(_request: IHttpRequest): Promise<IHttpResponse<IHealthcheckResponse>> {
    const iceCreamStock = IceCreamStockServiceFactory.create();

    const useCase = new HealthcheckUseCase(iceCreamStock);
    const healthy = await useCase.execute();

    return responseOk<IHealthcheckResponse>({ healthy });
  }
}

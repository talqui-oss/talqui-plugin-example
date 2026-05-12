/**
 * Healthcheck Use Case
 *
 * Checks if the provider connection is healthy.
 * Returns true/false rather than throwing — callers decide how to handle unhealthy state.
 */
import { HealthcheckFailedError } from '@/@application/errors/errors';
import { IUseCaseCommand } from '@/@application/usecases/IUseCase.abstract';
import { IIceCreamStockService } from '@/@application/services/ice-cream-stock';

export class HealthcheckUseCase implements IUseCaseCommand<void, Promise<boolean>> {
  constructor(private readonly iceCreamStock: IIceCreamStockService) {}

  async execute(): Promise<boolean> {
    const isHealthy = await this.iceCreamStock.healthcheck();

    if (!isHealthy) {
      throw new HealthcheckFailedError();
    }

    return isHealthy;
  }
}

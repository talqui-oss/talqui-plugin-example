/**
 * FlavorRead Use Case
 *
 * Reads a single flavor by ID from the provider.
 * The provider implementation handles the actual API call and entity conversion.
 */
import { IFlavor } from '@/@application/entities/@types/Flavor.types';
import { IUseCaseCommand } from '@/@application/usecases/IUseCase.abstract';
import { IIceCreamStockService } from '@/@application/services/ice-cream-stock';
import { IFlavorReadUseCaseProps } from '@/@application/usecases/flavors/@types/FlavorRead.types';

export class FlavorReadUseCase implements IUseCaseCommand<IFlavorReadUseCaseProps, Promise<IFlavor>> {
  constructor(private readonly iceCreamStock: IIceCreamStockService) {}

  async execute(props: IFlavorReadUseCaseProps): Promise<IFlavor> {
    return this.iceCreamStock.flavorRead({
      flavorID: props.flavorID,
    });
  }
}

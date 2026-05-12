/**
 * FlavorSearch Use Case
 *
 * REFERENCE USE CASE. Follow this pattern for every business action:
 *
 *   - Depend on the ABSTRACT service (`IIceCreamStockService`), never on a
 *     concrete provider. The factory injects the right implementation at
 *     the controller / tool layer.
 *   - Keep one method: `execute(props)`. Everything inside it is the
 *     business rule (here: "if no flavors match, raise FlavorNotFoundError").
 *   - Throw domain errors from `@/@application/errors/errors` instead of
 *     returning ad-hoc shapes — the error middleware will handle serialization.
 *
 * Both the HTTP controller and the MCP tool reuse this exact use case, so a
 * change in business logic propagates to every surface automatically.
 */
import { FlavorNotFoundError } from '@/@application/errors/errors';
import { IFlavor } from '@/@application/entities/@types/Flavor.types';
import { IUseCaseCommand } from '@/@application/usecases/IUseCase.abstract';
import { IIceCreamStockService } from '@/@application/services/ice-cream-stock';
import { IFlavorSearchUseCaseProps } from '@/@application/usecases/flavors/@types/FlavorSearch.types';

export class FlavorSearchUseCase implements IUseCaseCommand<IFlavorSearchUseCaseProps, Promise<IFlavor[]>> {
  constructor(private readonly iceCreamStock: IIceCreamStockService) {}

  async execute(props: IFlavorSearchUseCaseProps): Promise<IFlavor[]> {
    const flavors = await this.iceCreamStock.flavorSearch({
      field: props.field,
      value: props.value,
      limit: props.limit,
    });

    if (flavors.length === 0) {
      throw new FlavorNotFoundError();
    }

    return flavors;
  }
}

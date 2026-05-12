/**
 * OrderCreate Use Case
 *
 * Creates a new order through the provider. The provider handles
 * mapping our domain order format to its specific API format.
 */
import { IOrder } from '@/@application/entities/@types/Order.types';
import { IUseCaseCommand } from '@/@application/usecases/IUseCase.abstract';
import { IIceCreamStockService } from '@/@application/services/ice-cream-stock';
import { IOrderCreateUseCaseProps } from '@/@application/usecases/orders/@types/OrderCreate.types';

export class OrderCreateUseCase implements IUseCaseCommand<IOrderCreateUseCaseProps, Promise<IOrder>> {
  constructor(private readonly iceCreamStock: IIceCreamStockService) {}

  async execute(props: IOrderCreateUseCaseProps): Promise<IOrder> {
    return this.iceCreamStock.orderCreate({
      customerName: props.customerName,
      items: props.items,
    });
  }
}

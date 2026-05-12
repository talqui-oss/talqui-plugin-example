/**
 * StockList Use Case
 *
 * Lists stock items from the provider, optionally filtered by flavor.
 */
import { StockNotFoundError } from '@/@application/errors/errors';
import { IStockItem } from '@/@application/entities/@types/StockItem.types';
import { IUseCaseCommand } from '@/@application/usecases/IUseCase.abstract';
import { IIceCreamStockService } from '@/@application/services/ice-cream-stock';
import { IStockListUseCaseProps } from '@/@application/usecases/stock/@types/StockList.types';

export class StockListUseCase implements IUseCaseCommand<IStockListUseCaseProps, Promise<IStockItem[]>> {
  constructor(private readonly iceCreamStock: IIceCreamStockService) {}

  async execute(props: IStockListUseCaseProps): Promise<IStockItem[]> {
    const stockItems = await this.iceCreamStock.stockList({
      flavorID: props.flavorID,
      limit: props.limit,
    });

    if (stockItems.length === 0) {
      throw new StockNotFoundError();
    }

    return stockItems;
  }
}

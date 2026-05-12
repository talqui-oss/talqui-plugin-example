/**
 * StockItem Entity
 *
 * Domain representation of a stock inventory record for a given flavor.
 */
import { IStockItem } from '@/@application/entities/@types/StockItem.types';

export { IStockItem } from '@/@application/entities/@types/StockItem.types';

export class StockItem implements IStockItem {
  stockItemID: string;
  flavorID: string;
  quantity: number;
  unit: string;
  expiresAt: string | null;
  batchNumber: string | null;

  private constructor(data: IStockItem) {
    this.stockItemID = data.stockItemID;
    this.flavorID = data.flavorID;
    this.quantity = data.quantity;
    this.unit = data.unit;
    this.expiresAt = data.expiresAt;
    this.batchNumber = data.batchNumber;
  }

  static from(data: IStockItem): IStockItem {
    return new StockItem(data);
  }
}

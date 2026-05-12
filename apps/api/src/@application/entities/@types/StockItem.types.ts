/**
 * Unified StockItem interface — our internal domain representation.
 */
export interface IStockItem {
  stockItemID: string;
  flavorID: string;
  quantity: number;
  unit: string;
  expiresAt: string | null;
  batchNumber: string | null;
}

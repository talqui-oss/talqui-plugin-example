/**
 * Types mirroring the Plugin API's ice-cream domain (see apps/api).
 * Kept local to the widget so the front-end has no dependency on the backend package.
 */

/** A flavor as returned by `POST /flavors/search` and `POST /flavors/read`. */
export interface IFlavor {
  flavorID: string;
  name: string;
  category: string | null;
  pricePerScoop: number;
  isAvailable: boolean;
  allergens: string[];
}

/** A stock item as returned by `POST /stock/list`. */
export interface IStockItem {
  stockItemID: string;
  flavorID: string;
  quantity: number;
  unit: string;
  expiresAt: string | null;
  batchNumber: string | null;
}

/** A single line inside an order. */
export interface IOrderItem {
  flavorID: string;
  flavorName: string;
  scoops: number;
  price: number;
}

/** An order as returned by `POST /orders/create`. */
export interface IOrder {
  orderID: string;
  customerName: string;
  items: IOrderItem[];
  totalPrice: number;
  status: string;
  createdAt: string;
}

/**
 * Represents a single item within an order.
 */
export interface IOrderItem {
  flavorID: string;
  flavorName: string;
  scoops: number;
  price: number;
}

/**
 * Unified Order interface — our internal domain representation.
 */
export interface IOrder {
  orderID: string;
  customerName: string;
  items: IOrderItem[];
  totalPrice: number;
  status: string;
  createdAt: string;
}

/**
 * Order Entity
 *
 * Domain representation of a customer order.
 */
import { IOrder, IOrderItem } from '@/@application/entities/@types/Order.types';

export { IOrder, IOrderItem } from '@/@application/entities/@types/Order.types';

export class Order implements IOrder {
  orderID: string;
  customerName: string;
  items: IOrderItem[];
  totalPrice: number;
  status: string;
  createdAt: string;

  private constructor(data: IOrder) {
    this.orderID = data.orderID;
    this.customerName = data.customerName;
    this.items = data.items;
    this.totalPrice = data.totalPrice;
    this.status = data.status;
    this.createdAt = data.createdAt;
  }

  static from(data: IOrder): IOrder {
    return new Order(data);
  }
}

/**
 * In-memory implementation of IIceCreamStockService.
 *
 * Bridges the abstract service contract to the InMemory adapter.
 * Wraps raw adapter data into domain entities (Flavor, StockItem, Order)
 * so the rest of the application receives consistent shapes.
 */
import { Flavor, IFlavor } from '@/@application/entities/Flavor.entity';
import { StockItem, IStockItem } from '@/@application/entities/StockItem.entity';
import { Order, IOrder } from '@/@application/entities/Order.entity';
import { FlavorNotFoundError, StockNotFoundError } from '@/@application/errors/errors';
import { InMemoryIceCreamStockAdapter } from '@/@infra/adapters/ice-cream-stock/IceCreamStockAdapter.InMemory';
import { IIceCreamStockService } from './IceCreamStockService.abstract';
import {
  IFlavorSearchProps,
  IFlavorReadProps,
  IStockListProps,
  IStockReadProps,
  IOrderCreateProps,
} from './@types/IceCreamStockService.types';

export class InMemoryIceCreamStockService extends IIceCreamStockService {
  constructor(private readonly adapter: InMemoryIceCreamStockAdapter = new InMemoryIceCreamStockAdapter()) {
    super();
  }

  async flavorSearch(props: IFlavorSearchProps): Promise<IFlavor[]> {
    const raw = await this.adapter.searchFlavors(props.field, props.value, props.limit);
    return raw.map(Flavor.from);
  }

  async flavorRead(props: IFlavorReadProps): Promise<IFlavor> {
    const raw = await this.adapter.readFlavor(props.flavorID);
    if (!raw) {
      throw new FlavorNotFoundError();
    }
    return Flavor.from(raw);
  }

  async stockList(props: IStockListProps): Promise<IStockItem[]> {
    const raw = await this.adapter.listStock(props.flavorID, props.limit);
    return raw.map(StockItem.from);
  }

  async stockRead(props: IStockReadProps): Promise<IStockItem> {
    const raw = await this.adapter.readStock(props.stockItemID);
    if (!raw) {
      throw new StockNotFoundError();
    }
    return StockItem.from(raw);
  }

  async orderCreate(props: IOrderCreateProps): Promise<IOrder> {
    const raw = await this.adapter.createOrder({
      customerName: props.customerName,
      items: props.items,
    });
    return Order.from(raw);
  }

  async healthcheck(): Promise<boolean> {
    return this.adapter.healthcheck();
  }
}

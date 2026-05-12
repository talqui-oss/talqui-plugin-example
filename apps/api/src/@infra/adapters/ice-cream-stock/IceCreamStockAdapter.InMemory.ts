/**
 * In-memory adapter for the Ice Cream Shop demo.
 *
 * Stands in for a real provider (HTTP API, database, marketplace SDK) so
 * the boilerplate runs out of the box without any external dependency.
 *
 * REPLACE this file when wiring the plugin to your own backend:
 *
 *   - Keep the constructor / method signatures so the service that consumes
 *     it does not need to change.
 *   - Inject your HTTP/DB client through the constructor (no module-scoped
 *     state in production code — make it injectable so it can be mocked).
 *   - Translate raw external payloads into your domain entities using the
 *     entity `from(...)` factories (see `Flavor.entity.ts`, etc.).
 *
 * The demo store is module-scoped so multiple requests on the same process
 * share orders (handy for the inspector / curl test loop). Data does not
 * survive a restart by design — restart the dev server to reset state.
 */
import { uuidv7 } from 'uuidv7';

import { IFlavor } from '@/@application/entities/@types/Flavor.types';
import { IStockItem } from '@/@application/entities/@types/StockItem.types';
import { IOrder } from '@/@application/entities/@types/Order.types';

const flavors: IFlavor[] = [
  {
    flavorID: 'flavor-vanilla',
    name: 'Vanilla',
    category: 'classic',
    pricePerScoop: 3.5,
    isAvailable: true,
    allergens: ['milk'],
  },
  {
    flavorID: 'flavor-chocolate',
    name: 'Chocolate',
    category: 'classic',
    pricePerScoop: 3.75,
    isAvailable: true,
    allergens: ['milk', 'soy'],
  },
  {
    flavorID: 'flavor-strawberry',
    name: 'Strawberry',
    category: 'fruit',
    pricePerScoop: 4.0,
    isAvailable: true,
    allergens: ['milk'],
  },
  {
    flavorID: 'flavor-pistachio',
    name: 'Pistachio',
    category: 'premium',
    pricePerScoop: 5.5,
    isAvailable: true,
    allergens: ['milk', 'nuts'],
  },
  {
    flavorID: 'flavor-mango-sorbet',
    name: 'Mango Sorbet',
    category: 'sorbet',
    pricePerScoop: 4.25,
    isAvailable: true,
    allergens: [],
  },
  {
    flavorID: 'flavor-cookies-cream',
    name: 'Cookies & Cream',
    category: 'premium',
    pricePerScoop: 4.75,
    isAvailable: false,
    allergens: ['milk', 'wheat', 'soy'],
  },
];

const stock: IStockItem[] = [
  {
    stockItemID: 'stock-vanilla-1',
    flavorID: 'flavor-vanilla',
    quantity: 12,
    unit: 'liters',
    expiresAt: '2026-12-31',
    batchNumber: 'V-2026-01',
  },
  {
    stockItemID: 'stock-chocolate-1',
    flavorID: 'flavor-chocolate',
    quantity: 8,
    unit: 'liters',
    expiresAt: '2026-12-31',
    batchNumber: 'C-2026-01',
  },
  {
    stockItemID: 'stock-strawberry-1',
    flavorID: 'flavor-strawberry',
    quantity: 5,
    unit: 'liters',
    expiresAt: '2026-09-30',
    batchNumber: 'S-2026-04',
  },
  {
    stockItemID: 'stock-pistachio-1',
    flavorID: 'flavor-pistachio',
    quantity: 3,
    unit: 'liters',
    expiresAt: '2026-08-15',
    batchNumber: 'P-2026-02',
  },
  {
    stockItemID: 'stock-mango-1',
    flavorID: 'flavor-mango-sorbet',
    quantity: 6,
    unit: 'liters',
    expiresAt: '2026-10-15',
    batchNumber: 'M-2026-03',
  },
];

const orders = new Map<string, IOrder>();

export class InMemoryIceCreamStockAdapter {
  async searchFlavors(field: 'name' | 'category', value: string, limit?: number): Promise<IFlavor[]> {
    const needle = value.toLowerCase();
    const matched = flavors.filter((flavor) => {
      const haystack = field === 'name' ? flavor.name : (flavor.category ?? '');
      return haystack.toLowerCase().includes(needle);
    });
    return limit ? matched.slice(0, limit) : matched;
  }

  async readFlavor(flavorID: string): Promise<IFlavor | null> {
    return flavors.find((flavor) => flavor.flavorID === flavorID) ?? null;
  }

  async listStock(flavorID?: string, limit?: number): Promise<IStockItem[]> {
    const matched = flavorID ? stock.filter((s) => s.flavorID === flavorID) : stock;
    return limit ? matched.slice(0, limit) : matched;
  }

  async readStock(stockItemID: string): Promise<IStockItem | null> {
    return stock.find((s) => s.stockItemID === stockItemID) ?? null;
  }

  async createOrder(input: { customerName: string; items: { flavorID: string; scoops: number }[] }): Promise<IOrder> {
    const orderItems = input.items.map((item) => {
      const flavor = flavors.find((f) => f.flavorID === item.flavorID);
      if (!flavor) {
        throw new Error(`Unknown flavorID: ${item.flavorID}`);
      }
      return {
        flavorID: flavor.flavorID,
        flavorName: flavor.name,
        scoops: item.scoops,
        price: flavor.pricePerScoop * item.scoops,
      };
    });

    const order: IOrder = {
      orderID: uuidv7(),
      customerName: input.customerName,
      items: orderItems,
      totalPrice: orderItems.reduce((sum, item) => sum + item.price, 0),
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    orders.set(order.orderID, order);
    return order;
  }

  async healthcheck(): Promise<boolean> {
    return true;
  }
}

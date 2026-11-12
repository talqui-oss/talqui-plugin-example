/**
 * IceCreamStockService Abstract Class
 *
 * Pattern: Strategy / Abstract Service (the "agnostic service" pattern).
 * Layer:   Application (Domain Service).
 *
 * THIS IS THE CORE EDUCATIONAL PATTERN of the boilerplate.
 *
 * This abstract class defines the contract that ALL provider implementations
 * must follow. It is the "port" in the hexagonal-architecture sense.
 *
 * Key insight: business logic (use cases, controllers, MCP tools) depends
 * ONLY on this abstract class — never on a concrete provider. As a result:
 *
 *   1. Use cases call `service.flavorSearch(...)` without knowing whether
 *      the data is coming from an HTTP API, a database, an in-memory store
 *      or a marketplace SDK.
 *   2. The factory (`./IceCreamStockService.factory.ts`) chooses the right
 *      implementation at runtime, typically based on an env var of your own or on
 *      settings persisted in the plugin connection.
 *   3. Adding a new provider means implementing this contract once and
 *      registering it in the factory — no existing code changes.
 *
 * When you replace the Ice Cream Shop demo with your own domain, define
 * a new abstract class with this same shape (one method per business
 * action your plugin exposes), and follow the rest of the structure.
 */

import { IFlavor } from '@/@application/entities/@types/Flavor.types';
import { IStockItem } from '@/@application/entities/@types/StockItem.types';
import { IOrder } from '@/@application/entities/@types/Order.types';

/**
 * Re-export all types for convenience — consumers can import from either
 * the abstract or the types file.
 */
export {
  FlavorSearchField,
  IFlavorSearchProps,
  IFlavorReadProps,
  IStockListProps,
  IStockReadProps,
  IOrderCreateProps,
} from '@/@application/services/ice-cream-stock/@types/IceCreamStockService.types';

import {
  IFlavorSearchProps,
  IFlavorReadProps,
  IStockListProps,
  IStockReadProps,
  IOrderCreateProps,
} from '@/@application/services/ice-cream-stock/@types/IceCreamStockService.types';

/**
 * Abstract IceCreamStockService
 *
 * Each method receives provider-agnostic props and returns domain entities.
 * Implementations (Gelato, FrostyAPI, CreamCo) handle:
 * - Mapping internal field names to provider-specific field names
 * - Calling the low-level adapter
 * - Converting raw responses to entities via factory methods
 */
export abstract class IIceCreamStockService {
  // ============================================
  // Flavor Methods
  // ============================================

  /** Search for flavors by name or category */
  abstract flavorSearch(props: IFlavorSearchProps): Promise<IFlavor[]>;

  /** Read a single flavor by ID */
  abstract flavorRead(props: IFlavorReadProps): Promise<IFlavor>;

  // ============================================
  // Stock Methods
  // ============================================

  /** List stock items, optionally filtered by flavor */
  abstract stockList(props: IStockListProps): Promise<IStockItem[]>;

  /** Read a single stock item by ID */
  abstract stockRead(props: IStockReadProps): Promise<IStockItem>;

  // ============================================
  // Order Methods
  // ============================================

  /** Create a new order */
  abstract orderCreate(props: IOrderCreateProps): Promise<IOrder>;

  // ============================================
  // Health Methods
  // ============================================

  /** Check if the provider connection is healthy */
  abstract healthcheck(): Promise<boolean>;
}

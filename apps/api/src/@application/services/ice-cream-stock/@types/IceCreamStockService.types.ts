/**
 * IceCreamStockService Types
 *
 * Layer: Application (Service Types)
 *
 * Shared prop types for all service methods. These are the INPUT types
 * that the abstract service methods accept. They are provider-agnostic —
 * each provider implementation maps these to its own API format internally.
 *
 * Reference: ISPGatewayService.types.ts in ISPs
 */

/* ============================================
 * Flavor Method Props
 * ============================================ */

/** Which field to search flavors by */
export type FlavorSearchField = 'name' | 'category';

export interface IFlavorSearchProps {
  field: FlavorSearchField;
  value: string;
  limit?: number;
}

export interface IFlavorReadProps {
  flavorID: string;
}

/* ============================================
 * Stock Method Props
 * ============================================ */
export interface IStockListProps {
  flavorID?: string;
  limit?: number;
}

export interface IStockReadProps {
  stockItemID: string;
}

/* ============================================
 * Order Method Props
 * ============================================ */
export interface IOrderCreateProps {
  customerName: string;
  items: {
    flavorID: string;
    scoops: number;
  }[];
}

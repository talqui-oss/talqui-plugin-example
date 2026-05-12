/**
 * Unified Flavor interface — our internal domain representation.
 * Regardless of which provider the data comes from, it always looks like this.
 */
export interface IFlavor {
  flavorID: string;
  name: string;
  category: string | null;
  pricePerScoop: number;
  isAvailable: boolean;
  allergens: string[];
}

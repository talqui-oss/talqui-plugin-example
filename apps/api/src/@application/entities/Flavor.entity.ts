/**
 * Flavor Entity
 *
 * Layer: Application (Domain)
 *
 * Domain representation of an ice cream flavor. Use the `from()` factory
 * to instantiate; this keeps a single, deliberate construction path so
 * future providers (e.g. an HTTP adapter to a real supplier) can produce
 * consistent entities through their own mappers.
 */
import { IFlavor } from '@/@application/entities/@types/Flavor.types';

export { IFlavor } from '@/@application/entities/@types/Flavor.types';

export class Flavor implements IFlavor {
  flavorID: string;
  name: string;
  category: string | null;
  pricePerScoop: number;
  isAvailable: boolean;
  allergens: string[];

  private constructor(data: IFlavor) {
    this.flavorID = data.flavorID;
    this.name = data.name;
    this.category = data.category;
    this.pricePerScoop = data.pricePerScoop;
    this.isAvailable = data.isAvailable;
    this.allergens = data.allergens;
  }

  static from(data: IFlavor): IFlavor {
    return new Flavor(data);
  }
}

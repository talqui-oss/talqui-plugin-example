import { FlavorSearchField } from '@/@application/services/ice-cream-stock/@types/IceCreamStockService.types';

export interface IFlavorSearchUseCaseProps {
  field: FlavorSearchField;
  value: string;
  limit?: number;
}

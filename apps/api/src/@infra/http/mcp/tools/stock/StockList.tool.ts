/**
 * StockList MCP Tool
 *
 * Exposes the StockList use case as an MCP tool.
 */
import { z } from 'zod';

import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';
import { StockListUseCase } from '@/@application/usecases/stock/StockList.usecase';

export const stockListSchema = z.object({
  flavorID: z.string().describe('FlavorID to filter stock items by a specific flavor (Optional Field, send "" for empty)'),
});

type InputType = z.infer<typeof stockListSchema>;

export const stockListHandler = async (props: InputType) => {
  const iceCreamStock = IceCreamStockServiceFactory.create();

  const useCase = new StockListUseCase(iceCreamStock);
  const stockItems = await useCase.execute({
    flavorID: props.flavorID,
  });

  return {
    content: [{ type: 'text' as const, text: JSON.stringify(stockItems) }],
  };
};

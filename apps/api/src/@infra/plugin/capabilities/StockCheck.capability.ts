/**
 * "Check ice cream stock" — the demo capability, offered both as a workflow step and as a chatbot
 * block. It wraps the same `StockListUseCase` the HTTP route and the MCP tool call.
 *
 * To add your own: copy this file, change `id`/`inputs`/`outputs`/`writes`/`execute`, and add it to
 * `capabilities/index.ts`. Then restart the API and press "Sync" on the plugin in Talqui.
 */
import { z } from 'zod';

import { StockNotFoundError } from '@/@application/errors/errors';
import { IStockItem } from '@/@application/entities/@types/StockItem.types';
import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';
import { StockListUseCase } from '@/@application/usecases/stock/StockList.usecase';
import { ICapability } from '../@types/plugin.types';

const inputs = z.object({
  flavorID: z.string().min(1).describe('Flavor to check, e.g. "flavor-vanilla"'),
});

export const stockCheck: ICapability = {
  id: 'stock-check',
  version: 1,
  label: 'Check ice cream stock',
  description: 'Looks up how much of a flavor is in stock and branches on the result.',
  inputs,
  outputs: [
    { id: 'in_stock', label: 'In stock' },
    { id: 'out_of_stock', label: 'Out of stock' },
  ],
  writes: ['session.ice_cream_stock'],
  timeoutMs: 10_000,

  async execute(ctx) {
    const { flavorID } = inputs.parse(ctx.inputs);
    // The use case throws when nothing is stocked; for a flow that is a branch, not an error.
    const stockItems: IStockItem[] = await new StockListUseCase(IceCreamStockServiceFactory.create())
      .execute({ flavorID })
      .catch((error) => {
        if (error instanceof StockNotFoundError) return [];
        throw error;
      });
    const quantity = stockItems.reduce((total, item) => total + item.quantity, 0);

    return {
      output: quantity > 0 ? 'in_stock' : 'out_of_stock',
      // Variable values are always strings.
      variables: { session: { ice_cream_stock: String(quantity) } },
    };
  },
};

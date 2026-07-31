/**
 * OrderCreate MCP Tool
 *
 * Exposes the OrderCreate use case as an MCP tool.
 */
import { z } from 'zod';

import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';
import { OrderCreateUseCase } from '@/@application/usecases/orders/OrderCreate.usecase';
import { InvalidOrderItemsError } from '@/@application/errors/errors';
import { parseKeyValueLines } from '@/utils/parseKeyValueLines';

export const orderCreateSchema = z.object({
  customerName: z.string().min(1).describe('The name of the customer placing the order.'),
  items: z
    .string()
    .describe(
      'Items to order as a simple "flavorID: scoops" list, one pair per line. flavorID comes from flavor_search results, scoops must be 1-10. Example: "flavor-vanilla: 2\\nflavor-chocolate: 3".'
    ),
});

type InputType = z.infer<typeof orderCreateSchema>;

function parseItems(raw: string): Array<{ flavorID: string; scoops: number }> {
  let parsed: Record<string, string | number | boolean | null>;
  try {
    parsed = parseKeyValueLines(raw);
  } catch {
    throw new InvalidOrderItemsError();
  }

  const entries = Object.entries(parsed);
  if (entries.length === 0) {
    throw new InvalidOrderItemsError();
  }

  return entries.map(([flavorID, scoops]) => {
    if (typeof scoops !== 'number' || scoops < 1 || scoops > 10) {
      throw new InvalidOrderItemsError();
    }
    return { flavorID, scoops };
  });
}

export const orderCreateHandler = async (props: InputType) => {
  const iceCreamStock = IceCreamStockServiceFactory.create();

  const useCase = new OrderCreateUseCase(iceCreamStock);
  const order = await useCase.execute({
    customerName: props.customerName,
    items: parseItems(props.items),
  });

  return {
    content: [{ type: 'text' as const, text: JSON.stringify(order) }],
  };
};

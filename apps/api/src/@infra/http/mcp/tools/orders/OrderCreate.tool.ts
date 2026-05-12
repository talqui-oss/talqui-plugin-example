/**
 * OrderCreate MCP Tool
 *
 * Exposes the OrderCreate use case as an MCP tool.
 */
import { z } from 'zod';

import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';
import { OrderCreateUseCase } from '@/@application/usecases/orders/OrderCreate.usecase';

export const orderCreateSchema = z.object({
  customerName: z.string().min(1).describe('The name of the customer placing the order.'),
  items: z
    .array(
      z.object({
        flavorID: z.string().describe('The flavorID to order (from flavor_search results).'),
        scoops: z.number().min(1).max(10).describe('Number of scoops for this flavor (1-10).'),
      })
    )
    .min(1)
    .describe('Array of items to order. Each item has a flavorID and scoop count.'),
});

type InputType = z.infer<typeof orderCreateSchema>;

export const orderCreateHandler = async (props: InputType) => {
  const iceCreamStock = IceCreamStockServiceFactory.create();

  const useCase = new OrderCreateUseCase(iceCreamStock);
  const order = await useCase.execute({
    customerName: props.customerName,
    items: props.items,
  });

  return {
    content: [{ type: 'text' as const, text: JSON.stringify(order) }],
  };
};

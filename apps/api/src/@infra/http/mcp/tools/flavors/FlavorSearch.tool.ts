/**
 * FlavorSearch MCP Tool
 *
 * REFERENCE TOOL. Mirror this shape for every MCP tool you expose:
 *
 *   - `<tool>Schema`: Zod object with `.describe()` on EVERY field. The
 *     Talqui virtual agent reads these descriptions to decide when to call
 *     the tool and how to fill the arguments. Treat them as user-facing
 *     documentation, not internal comments.
 *   - `<tool>Handler`: async function that receives the validated inputs,
 *     runs the use case (same one the HTTP controller uses) and returns an
 *     MCP `content` payload.
 *
 * After adding or changing a tool, validate it with `pnpm mcp:inspect`
 * before sending the endpoint to the Talqui homologation team.
 */
import { z } from 'zod';

import { IceCreamStockServiceFactory } from '@/@application/services/ice-cream-stock/IceCreamStockService.factory';
import { FlavorSearchUseCase } from '@/@application/usecases/flavors/FlavorSearch.usecase';

export const flavorSearchSchema = z.object({
  field: z
    .enum(['name', 'category'])
    .describe('Which field to search by: "name" for flavor name, "category" for flavor category.'),
  value: z.string().describe('The search value to look for.'),
});

type InputType = z.infer<typeof flavorSearchSchema>;

export const flavorSearchHandler = async (props: InputType) => {
  const iceCreamStock = IceCreamStockServiceFactory.create();

  const useCase = new FlavorSearchUseCase(iceCreamStock);
  const flavors = await useCase.execute({
    field: props.field,
    value: props.value,
  });

  return {
    content: [{ type: 'text' as const, text: JSON.stringify(flavors) }],
  };
};

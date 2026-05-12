/**
 * MCP Tools Registration
 *
 * Single source of truth for which tools this plugin exposes through MCP.
 * Each `router.register(...)` call:
 *
 *   1. Publishes a tool name to the MCP `tools/list` response.
 *   2. Hands the Zod input schema to the Talqui AI agent so it understands
 *      what arguments the tool accepts (use `.describe()` on every field
 *      — the agent reads it).
 *   3. Wraps the handler in centralized error handling (domain errors are
 *      serialized into a text response automatically).
 *
 * The empty array (`[]`) is the per-tool middleware chain. Add middlewares
 * here when you need cross-cutting behavior, e.g.:
 *
 *   const requireAuth = (_meta, _h, next) => async (props) => {
 *     if (!isAuthorized(props)) throw new UnauthorizedError();
 *     return next(props);
 *   };
 *   router.register('foo', [requireAuth], { ... });
 *
 * After adding or modifying a tool, run `pnpm mcp:inspect` to validate it.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { ToolsRouter } from '@/server/mcp-tools-router';
import { catchError, isDomainError } from '@/@application/errors/errors';

import { flavorSearchSchema, flavorSearchHandler } from './flavors/FlavorSearch.tool';
import { stockListSchema, stockListHandler } from './stock/StockList.tool';
import { orderCreateSchema, orderCreateHandler } from './orders/OrderCreate.tool';

export const registerTools = (server: McpServer) => {
  const router = new ToolsRouter(server, { catchError, isDomainError });

  router.register('flavor_search', [], {
    description: 'Search for ice cream flavors by name or category',
    inputSchema: flavorSearchSchema,
    handler: flavorSearchHandler,
  });

  router.register('stock_list', [], {
    description: 'List stock inventory items, optionally filtered by flavorID',
    inputSchema: stockListSchema,
    handler: stockListHandler,
  });

  router.register('order_create', [], {
    description: 'Create a new ice cream order for a customer with selected flavors and scoop counts',
    inputSchema: orderCreateSchema,
    handler: orderCreateHandler,
  });
};

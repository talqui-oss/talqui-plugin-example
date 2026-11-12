/**
 * Express-like router for MCP tools with middleware chain support
 * and centralized error handling.
 */
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { ICatchErrorDeps } from './types';
import { normalizeOpenAiSafeSchema } from './normalizeOpenAiSafeSchema';

export interface ToolDefinition {
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inputSchema: z.ZodObject<any>;
  handler: ToolHandler;
}

export interface ToolMetadata {
  title: string;
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inputSchema: z.ZodObject<any>;
}

export type ToolHandler = (
  props: unknown,
  connection?: unknown
) => Promise<{ content: Array<{ type: 'text'; text: string }> }>;

export type MiddlewareFunction = (metadata: ToolMetadata, handler: ToolHandler, next: ToolHandler) => ToolHandler;

export class ToolsRouter {
  constructor(
    private readonly server: McpServer,
    private readonly errorHandler: ICatchErrorDeps
  ) {}

  register(toolName: string, middlewares: MiddlewareFunction[], toolDefinition: ToolDefinition): void {
    const metadata: ToolMetadata = {
      title: toolName,
      description: toolDefinition.description,
      inputSchema: toolDefinition.inputSchema,
    };

    let wrappedHandler: ToolHandler = toolDefinition.handler;

    for (let i = middlewares.length - 1; i >= 0; i--) {
      const middleware = middlewares[i];
      const nextHandler = wrappedHandler;
      const nextFn = async (props: unknown, connection?: unknown) => nextHandler(props, connection);
      wrappedHandler = middleware(metadata, nextHandler, nextFn);
    }

    const errorHandledHandler = async (props: unknown) => {
      try {
        return await wrappedHandler(props);
      } catch (error) {
        console.error('[mcp] Tool handler error', {
          toolName,
          name: (error as Error)?.name,
          message: (error as Error)?.message,
        });
        const handledError = this.errorHandler.catchError(error);
        return {
          content: [{ type: 'text' as const, text: handledError.message }],
        };
      }
    };

    this.server.registerTool(
      toolName,
      {
        title: toolName,
        description: toolDefinition.description,
        inputSchema: normalizeOpenAiSafeSchema(toolDefinition.inputSchema).strict(),
      },
      errorHandledHandler
    );
  }
}

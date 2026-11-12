/**
 * Sets up an MCP (Model Context Protocol) server on an existing Express app.
 * Stateless: one transport instance per request.
 *
 * Registers on the given Express app:
 *  - OPTIONS  /mcp  → CORS preflight
 *  - GET      /mcp  → 405 (MCP only supports POST in stateless mode)
 *  - POST/ALL /mcp  → main endpoint
 */
import { Express, RequestHandler } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

export interface IMcpServerConfig {
  name: string;
  version: string;
  title: string;
  websiteUrl?: string;
  routePath?: string;
  /** Runs before the MCP handler (authentication). */
  auth?: RequestHandler;
}

export const registerMcpServer = (app: Express, config: IMcpServerConfig): McpServer => {
  const routePath = config.routePath || '/mcp';

  const server = new McpServer({
    name: config.name,
    version: config.version,
    title: config.title,
    websiteUrl: config.websiteUrl,
  });
  console.log('[mcp] Server created');

  app.options(routePath, (req, res) => {
    res
      .set({
        'Access-Control-Allow-Origin': req.headers.origin || '*',
        'Access-Control-Allow-Headers': 'Content-Type,MCP-Protocol-Version',
        'Access-Control-Allow-Methods': 'POST,OPTIONS',
        'Access-Control-Expose-Headers': 'MCP-Protocol-Version',
      })
      .status(204)
      .end();
  });

  app.get(routePath, (_req, res) => {
    res.set('Allow', 'POST,OPTIONS').status(405).end();
  });

  app.all(routePath, ...(config.auth ? [config.auth] : []), async (req, res) => {
    try {
      const transport = new StreamableHTTPServerTransport({
        enableJsonResponse: true,
        sessionIdGenerator: undefined,
      });

      res.on('close', () => {
        transport.close();
      });

      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error('[mcp] Request error', { name: (error as Error)?.name, message: (error as Error)?.message });
      return res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Internal Server Error' },
        id: null,
      });
    }
  });

  return server;
};

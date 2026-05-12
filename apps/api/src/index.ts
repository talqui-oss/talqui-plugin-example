/**
 * Application Entry Point
 *
 * Wires together the three responsibilities of a Talqui plugin:
 *
 *   1. An Express HTTP server (REST surface under `/v1/*`).
 *   2. An MCP server (`POST /mcp`) that exposes tools to the Talqui AI agent.
 *   3. An optional SocketIO + REST bridge to the Talqui Core RTM channel
 *      (Plugin Controller) that registers this plugin with Talqui.
 *
 * Order matters: the MCP routes must be mounted on the Express app
 * BEFORE `server.listen()` so the global `catchError` and `notFound`
 * middlewares (added inside `listen()`) sit at the very end of the
 * pipeline.
 *
 * Adapt this file when you need to:
 *   - register additional global middleware (auth, rate-limit, etc.)
 *   - bootstrap shared dependencies (DB pool, cache client, queues)
 *   - decide which providers/services are wired into the factory
 *
 * The boilerplate is intentionally dependency-light: no SSM, no Pino,
 * no OpenTelemetry. Swap any of these for the implementation that
 * fits your stack.
 */
import 'dotenv/config';

import { HttpServer } from '@/server/http-server';
import { registerMcpServer } from '@/server/mcp-server';
import { catchError, isDomainError } from '@/@application/errors/errors';
import Plugin from '@/@infra/plugin-controller';
import pkg from '@/utils/package';
import { buildRoutes } from '@/@infra/http/express/routes';
import { registerTools } from '@/@infra/http/mcp/tools';

const server = HttpServer.init({
  routes: buildRoutes(),
  errorHandler: { catchError, isDomainError },
  locals: { $plugin: Plugin },
});

/**
 * Register the MCP server before listen() so its routes are mounted
 * before the catchError/notFound middlewares.
 */
const mcpServer = registerMcpServer(server.getApp(), {
  name: pkg.get().name,
  version: pkg.get().version,
  title: pkg.get().description || 'Talqui Plugin',
});
registerTools(mcpServer);

/**
 * Initialize the plugin and set up the connection to the Talqui RTM.
 * Skip if PLUGIN_ID / RTM_API_ADDRESS aren't set (useful for local dev).
 */
if (process.env.PLUGIN_ID && process.env.RTM_API_ADDRESS) {
  Plugin.init();
} else {
  console.warn('[server] PLUGIN_ID or RTM_API_ADDRESS not set — skipping Talqui RTM connection. HTTP/MCP will still run.');
}

server.listen();

process.on('unhandledRejection', (reason, p) => {
  console.error('[server] UnhandledRejection', { reason, p });
});

process.on('uncaughtException', (err) => {
  console.error('[server] UncaughtException', err);
  process.exit(1);
});

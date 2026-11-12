/**
 * Application Entry Point
 *
 * Wires together the three responsibilities of a Talqui plugin:
 *
 *   1. An Express HTTP server (REST surface under `/v1/*`).
 *   2. An MCP server (`POST /mcp`) that exposes tools to the Talqui AI agent,
 *      declared in the manifest (`mcp.path`) and guarded by the invoke token.
 *   3. The Talqui plugin routes (discovery manifest, icon, capability invokes,
 *      widget iframe), mounted before helmet.
 *   4. A SocketIO + REST bridge to the Talqui platform (Plugin Controller),
 *      started only once the plugin is registered.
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
import { buildTalquiPluginRouter } from '@/@infra/plugin/router';
import { hasPlatformCredential } from '@/@infra/adapters/talquiAuthorization';
import { describeError } from '@/utils/describeError';
import { assertAuthOptOuts } from '@/utils/authOptOut';
import { requireMcpInvoke } from '@/@infra/plugin/invoke-guard';

/**
 * Invalid configuration stops the boot with one readable line: half-pasted
 * credentials, WIDGET_AUTH_DISABLED / MCP_AUTH_DISABLED where they are not allowed, or a plugin.config.ts / PUBLIC_URL the manifest schema refuses.
 */
const failBoot = (error: unknown): never => {
  console.error(`[server] Boot failed: ${(error as Error).message}`);
  process.exit(1);
};

let registered = false;
let pluginRouter: ReturnType<typeof buildTalquiPluginRouter>;
try {
  registered = hasPlatformCredential();
  assertAuthOptOuts(registered);
  pluginRouter = buildTalquiPluginRouter();
} catch (error) {
  failBoot(error);
}

const server = HttpServer.init({
  beforeHelmet: [pluginRouter!],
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
  // POST /mcp only answers Talqui's AI callers, with the invoke token bound to this plugin.
  auth: requireMcpInvoke,
});
registerTools(mcpServer);

/**
 * Before the registration there is no credential: the API serves the discovery
 * manifest (the registration reads it) and opens no connection to Talqui.
 */
if (registered) {
  Plugin.init();
} else {
  console.warn(
    '[server] PluginNotRegistered: serving /.well-known/talqui-plugin only. Register the plugin in Talqui, paste the credentials block into .env and restart.'
  );
}

server.listen();

process.on('unhandledRejection', (reason) => {
  console.error('[server] UnhandledRejection', describeError(reason));
});

process.on('uncaughtException', (err) => {
  console.error('[server] UncaughtException', describeError(err));
  process.exit(1);
});

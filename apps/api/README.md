<div align="center">

# Talqui Plugin API

**The Express + MCP backend for a Talqui plugin — bridge your systems to Talqui's omni-channel platform and its virtual AI agent.**

[![Node](https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white)](.nvmrc)
[![Express](https://img.shields.io/badge/express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MCP](https://img.shields.io/badge/MCP-1.24-000000)](https://modelcontextprotocol.io)
[![Zod](https://img.shields.io/badge/zod-4-3068B7)](https://zod.dev/)

</div>

---

## Table of Contents

- [Overview](#overview)
- [What you get out of the box](#what-you-get-out-of-the-box)
- [Architecture](#architecture)
  - [Clean architecture layers](#clean-architecture-layers)
  - [Request flow — HTTP](#request-flow--http)
  - [Request flow — MCP](#request-flow--mcp)
  - [Talqui plugin routes](#talqui-plugin-routes)
  - [Authenticating to Talqui](#authenticating-to-talqui)
  - [Plugin Controller (Talqui RTM)](#plugin-controller-talqui-rtm)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Environment configuration](#environment-configuration)
- [Development workflow](#development-workflow)
  - [Running the dev server](#running-the-dev-server)
  - [Inspecting your MCP tools](#inspecting-your-mcp-tools)
  - [Production build](#production-build)
- [HTTP API reference (demo)](#http-api-reference-demo)
- [MCP tools reference (demo)](#mcp-tools-reference-demo)
- [Extending the boilerplate](#extending-the-boilerplate)
  - [Replacing the demo domain](#replacing-the-demo-domain)
  - [Adding a new HTTP route](#adding-a-new-http-route)
  - [Adding a new MCP tool](#adding-a-new-mcp-tool)
  - [Writing a real provider adapter](#writing-a-real-provider-adapter)
  - [Adding a workflow step or chatbot block](#adding-a-workflow-step-or-chatbot-block)
  - [Who may call what](#who-may-call-what)
- [Folder structure](#folder-structure)
- [Conventions and code style](#conventions-and-code-style)
- [Error handling](#error-handling)
- [Logging](#logging)
- [Deployment](#deployment)
- [Registering the plugin](#registering-the-plugin)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Overview

This package is the backend application of the [Talqui Plugin Boilerplate](../../README.md) monorepo. It is a standalone Node.js / TypeScript backend that exposes:

- **REST endpoints** under `/v1/*` for direct integration calls.
- **An MCP (Model Context Protocol) endpoint** at `POST /mcp` for the Talqui AI agent, copilot and public MCP gateway, declared in the manifest and guarded by the same invoke token as the capabilities.
- **The Talqui plugin routes**: the discovery manifest (`/.well-known/talqui-plugin`) Talqui reads to register the plugin, and the guarded capability routes (`/.talqui/...`) Workflows and the chatbot invoke.
- **A SocketIO + REST bridge** to the Talqui platform, authenticated as the plugin's OAuth client, started once the plugin is registered.

It ships with a complete **Ice Cream Shop demo** so you can run it the moment you clone the repo and see exactly how to wire your own domain in afterwards.

## What you get out of the box

- ✅ Express 5 HTTP server with helmet, CORS, JSON parsing, and a JSON error envelope already configured
- ✅ MCP server with stateless transport, tool registration, and centralized error handling
- ✅ Clean-architecture skeleton (entities · use cases · abstract services · adapters · controllers)
- ✅ Zod validation on every controller and tool input
- ✅ Hierarchical domain errors (`AccessError` · `ValidationError` · `InfrastructureError`)
- ✅ Discovery manifest, one demo workflow step + chatbot block, and a fail-closed guard for their invokes
- ✅ OAuth `client_credentials` towards Talqui (cached token, renewal, one retry on 401), nothing secret in the logs
- ✅ Operator authentication on the routes the widget calls
- ✅ Real-time events from your tenant via the Plugin Controller
- ✅ `tsx watch` dev server with hot reload — no nodemon, no docker, no Redis, no Mongo, no AWS SSM
- ✅ Zero internal Talqui dependencies — `pnpm install` resolves entirely against the public npm registry

## Architecture

### Clean architecture layers

```
┌────────────────────────────────────────────────────────────────┐
│  Entry point (src/index.ts)                                    │
│  Bootstraps HTTP + MCP servers, optionally joins Talqui RTM    │
└────────────────────────────────────────────────────────────────┘
                          │
            ┌─────────────┴─────────────┐
            ▼                           ▼
┌──────────────────────┐    ┌──────────────────────┐
│  src/server/         │    │  src/@infra/         │
│  (HTTP + MCP infra)  │    │  Routes, controllers,│
│                      │    │  MCP tools, Plugin   │
│  - http-server.ts    │    │  Controller, adapters│
│  - mcp-server.ts     │    │                      │
│  - mcp-tools-router  │    │  Depends on →        │
│  - route-adapter.ts  │    │  src/@application/   │
│  - health.ts         │    │                      │
│  - error-middleware  │    └──────────┬───────────┘
│  - responses.ts      │               │
│  - types.ts          │               ▼
└──────────────────────┘    ┌──────────────────────┐
                            │  src/@application/   │
                            │  Domain layer        │
                            │                      │
                            │  - entities/         │
                            │  - errors/           │
                            │  - services/         │
                            │  - usecases/         │
                            └──────────────────────┘
```

The arrows always point inward: infrastructure depends on the application layer, never the reverse. Use cases speak to abstract services; the factory (in `@application/services/.../factory.ts`) decides which concrete adapter to wire in.

### Request flow — HTTP

```
Client ──HTTP──> Express ──> contextInjection ──> health/routes ──> adaptRoute(controller)
                                                                          │
                                                                          ▼
                                                                Controller.handle()
                                                                  ├─ Zod.parse(...)
                                                                  ├─ Factory.create()
                                                                  ├─ new UseCase(service).execute()
                                                                  └─ responseOk({...})
                                                                          │
Client <───── JSON ────── catchError <── (any thrown DomainError) ─────────┘
```

Controllers stay thin: validate → create service → run use case → return DTO. Anything richer belongs in the use case or the service.

### Request flow — MCP

```
MCP client ──POST /mcp──> StreamableHTTPServerTransport (stateless, one per request)
                                                                     │
                                                                     ▼
                                                         McpServer.registerTool() handler
                                                                     │
                                                         ┌───────────┴───────────┐
                                                         ▼                       ▼
                                                   ToolsRouter            (no middleware
                                                   (error wrap)            in the demo —
                                                                           add middlewares
                                                                           in tools/index.ts
                                                                           if you need them)
                                                         │
                                                         ▼
                                                   tool.handler(props) → uses the same
                                                                          use cases as HTTP
```

The MCP and HTTP entrypoints **share the same use cases**. A bug fix in `FlavorSearchUseCase` reaches both clients automatically.

### Talqui plugin routes

Mounted by [`src/@infra/plugin/router.ts`](src/@infra/plugin/router.ts), **before `helmet()`** so that the Talqui Web App (another origin) can load the icon and embed the widget:

| Method | Path | Caller | Notes |
|---|---|---|---|
| `GET` | `/.well-known/talqui-plugin` | Talqui (registration, "Sync") | The manifest, `application/talqui-plugin+json`, with `ETag`. Built from [`src/plugin.config.ts`](src/plugin.config.ts) and `capabilities/`. `plugin.urn` is `PLUGIN_URN` when set |
| `GET` | `/.talqui/assets/icon.svg` | Operator's browser | `public/icon.svg`, with `Cross-Origin-Resource-Policy: cross-origin` |
| `POST` | `/.talqui/install-hooks/pre` | Talqui (registration) | Example install hook. Unauthenticated by nature (it runs before you have credentials). Must stay on the manifest's origin |
| `POST` | `/.talqui/workflow-steps/:id/execute` | Talqui Workflows | Guarded |
| `POST` | `/.talqui/chatbot-blocks/:id/execute` | Talqui chatbot | Guarded |
| `POST` | `/mcp` | Talqui AI agent / copilot, public MCP gateway | Guarded. Declared as `mcp: { path: '/mcp' }` in `plugin.config.ts`; mounted by `src/server/mcp-server.ts` |
| `GET` | `/widget/*` | Operator's browser | The `apps/widget` build, when it exists |

An invoke is `{ version, tenantID, inputs, context }` and the answer is `{ output, variables? }`, where `output` is one of the capability's declared outputs and `variables` are strings written to `session.*` / `contact.*`.

**The invoke guard** ([`src/@infra/plugin/invoke-guard.ts`](src/@infra/plugin/invoke-guard.ts)) is security code kept in one file, shared by the capability routes and `POST /mcp`. Talqui calls either with a short-lived token issued for *this* plugin; the guard asks the Talqui auth service about it (introspection, authenticated with your client) and accepts only: an active token, from an allowed caller, whose audience is your `PLUGIN_URN`, for your tenant, with no other tenant in the body. The allowed callers differ per surface: Talqui Workflows and the Talqui chatbot for capabilities; the Talqui AI (`urn:talqui:agents:0`) and the public MCP gateway (`urn:talqui:services-ai:0`) for MCP. A capability refusal is 401 or 403 (502/503 when the auth service cannot be reached; still refused). On `POST /mcp` every refusal is a JSON-RPC 401 with `WWW-Authenticate: Bearer`, including a `tools/call` whose `arguments.tenantID` is not your tenant; `GET /mcp` stays 405 and `OPTIONS` stays open for CORS. An active introspection answer is kept in memory for up to 60 seconds (never past the token's expiry), so repeated invokes with the same token cost one call to the auth service; the caller, audience and tenant checks still run on every request, and refusals are never cached. The cache is per process: a token revoked at Talqui keeps working on an instance for up to 60 seconds. It mirrors the rules of Talqui's internal plugin SDK and MCP server package; the file header names the versions. Do not loosen it.

The manifest schema in [`src/@infra/plugin/manifest.ts`](src/@infra/plugin/manifest.ts) is likewise a local copy. `pnpm manifest:check [url]` validates a served manifest against it.

### Authenticating to Talqui

[`src/@infra/adapters/talquiAuthorization.ts`](src/@infra/adapters/talquiAuthorization.ts) is the one place that knows the plugin's credential:

- `POST ${AUTH_URL}/api/auth/oauth2/token` with HTTP Basic (`AUTH_CLIENT_ID:AUTH_CLIENT_SECRET`) and `grant_type=client_credentials` returns an opaque access token valid for 1 hour.
- The token is cached in memory, renewed 5 minutes before it expires, and concurrent callers share one request.
- `withTalquiAuthorization(axiosInstance)` adds `Authorization: Bearer <token>` to every request and, on a 401, fetches a new token and retries **once**.
- `hasPlatformCredential()` tells "not registered" (nothing set) from "registered", and throws on a partial set.

To call the Talqui API from your own code, wrap an axios instance the same way the Plugin Controller does.

### Plugin Controller (Talqui RTM)

Once the plugin is registered, [`src/@infra/plugin-controller/index.ts`](src/@infra/plugin-controller/index.ts) opens a SocketIO connection to the Talqui RTM endpoint.

The Plugin Controller:

- Sends the plugin's access token in the socket handshake through a callback, so every reconnection uses a fresh token.
- Polls `/services/plugin/<PLUGIN_ID>/connections/` periodically (configurable via `POOLING_INTERVAL`).
- Emits `plugin:connect:tenants` / `plugin:disconnect:tenants` so Talqui knows which tenants this instance serves (for a self-registered plugin: your own tenant).
- Re-emits every inbound event: subscribe with `Plugin.on('<event>', handler)`. Each one is logged as `RtmEventReceived`.
- Exposes `Plugin.getConnection({ tenantID })` so your own code can look up the connection settings of a tenant.

Before registration nothing is opened: the API logs `PluginNotRegistered` once and serves the manifest, the demo routes and MCP.

## Prerequisites

- **Node.js ≥ 24** (use [`.nvmrc`](.nvmrc) with `nvm` for an exact match)
- **pnpm ≥ 10** (`npm install -g pnpm`)
- A POSIX shell (macOS, Linux, or WSL on Windows)

## Quick start

From the **monorepo root**:

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm dev
```

That's it. The server is now listening on `http://localhost:9050`.

```bash
# Heartbeat
curl http://localhost:9050/

# Demo HTTP routes (need WIDGET_AUTH_DISABLED="true" in .env: local development only)
curl -X POST http://localhost:9050/v1/flavors/search \
  -H 'content-type: application/json' \
  -d '{"field":"name","value":"choc"}'

# The discovery manifest Talqui reads at registration
curl http://localhost:9050/.well-known/talqui-plugin
pnpm manifest:check

# MCP tool catalog (needs MCP_AUTH_DISABLED="true" in .env: local development only)
curl -X POST http://localhost:9050/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -H 'mcp-protocol-version: 2024-11-05' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Environment configuration

`apps/api/.env` is loaded at startup via `dotenv/config`. With **no credential** set the API runs unregistered. The five registration variables are **all or nothing**: a partial set stops the boot with a message naming what is missing.

| Variable | Purpose | Default |
|---|---|---|
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | HTTP port | `9050` in `.env.example` |
| `PUBLIC_URL` | Public https origin of this API. Becomes the widget address in the manifest (`<PUBLIC_URL>/widget/`). Empty = no widget declared | — |
| `REST_API_ADDRESS` | Talqui core REST API. Required once registered | `https://api.talqui.chat` |
| `RTM_API_ADDRESS` | Talqui RTM socket. Required once registered | `https://message-socket.talqui.chat` |
| `PLUGIN_ID` | Registration block: the plugin's ID | — |
| `PLUGIN_URN` | Registration block: the identity Talqui assigned, `urn:talqui:<slug>:<major>:<tenantID>`. Served in the manifest and checked on every invoke. It is **not** a provider switch | — |
| `AUTH_URL` | Registration block: the Talqui auth service | — |
| `AUTH_CLIENT_ID` / `AUTH_CLIENT_SECRET` | Registration block: your plugin's OAuth client. The secret is shown once | — |
| `POOLING_INTERVAL` | Tenant-connection refresh interval (ms) | `60000` |
| `MCP_AUTH_DISABLED` | **Local development only.** `true` opens `POST /mcp` to anyone (MCP Inspector, curl). Refused at boot in production or on a registered plugin | off |
| `WIDGET_AUTH_DISABLED` | **Local development only.** `true` opens the `/v1` routes to anyone. Refused at boot in production or on a registered plugin | off |
| `PLUGIN_TOKEN` | **Legacy plugins only.** When set, the API sends the old `Plugin` credential instead of the OAuth token | — |

> ⚠️ **Never commit `.env`**. The `.gitignore` already excludes it. The API never logs the secret or a token; keep it that way in your own code (see [Logging](#logging)).

## Development workflow

### Running the dev server

```bash
pnpm dev            # from the monorepo root, runs `turbo run dev`
# or, scoped:
pnpm --filter plugin/api dev
```

Under the hood this runs `tsx watch --tsconfig tsconfig.json src/index.ts`. It compiles and runs TypeScript in a single process with hot reload — every save restarts the server in milliseconds, with no nodemon/tsc-watch/bash plumbing in between.

Hit `Ctrl+C` to stop. The port is released immediately.

### Inspecting your MCP tools

Open a **second terminal** while the dev server is running:

```bash
pnpm mcp:inspect
```

This launches the official [`@modelcontextprotocol/inspector`](https://github.com/modelcontextprotocol/inspector) pre-configured against [`apps/api/mcp.json`](mcp.json). The inspector opens in your browser and connects to `http://localhost:9050/mcp` automatically.

What to do in the inspector:

1. Confirm every tool you registered shows up under **Tools**.
2. Inspect each tool's input schema — make sure the names and `.describe()` text are clear (the Talqui agent reads these to decide when to use your tool).
3. Call each tool with realistic arguments and verify the responses match what your business expects.
4. Repeat for any new tool you add.

`POST /mcp` is **closed by default** (401 until the plugin is registered, and then only Talqui's AI callers get in). To use the inspector or `curl` locally, set `MCP_AUTH_DISABLED="true"` in `apps/api/.env`. **Local development only:** the API prints a `McpAuthDisabled` warning at boot and refuses to boot with it in production or on a registered plugin. How the tools reach the Talqui AI (manifest `mcp.path`, "Sync", platform flag) is in the [root README](../../README.md#mcp-tools-for-the-talqui-ai).

### Production build

```bash
pnpm --filter plugin/api build      # tsc + tsc-alias → dist/
pnpm --filter plugin/api start      # node --enable-source-maps dist/index.js
```

The build outputs CommonJS to `dist/`, transforms `@/*` path aliases into relative paths (`tsc-alias`), and ships source maps so production stack traces remain readable.

## HTTP API reference (demo)

All routes return JSON. Errors follow a consistent envelope:

```json
{ "errors": [{ "statusCode": 400, "error": "ErrorName", "error_code": 1234, "message": "…" }] }
```

### Health endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET`  | `/` | Heartbeat (`PONG`) |
| `GET`  | `/readiness` or `/healthz` | Liveness probe (always 200 while the process is up) |
| `GET`  | `/healthcheck` or `/liveness` | Runs custom checks declared in `HttpServer.init({ health })` |

### Demo: Ice Cream Shop

| Method | Path | Body | Description |
|---|---|---|---|
| `POST` | `/v1/flavors/search` | `{ field: 'name' \| 'category', value, limit? }` | Searches the in-memory flavor catalog |
| `POST` | `/v1/flavors/read` | `{ flavorID }` | Reads a single flavor |
| `POST` | `/v1/stock/list` | `{ flavorID?, limit? }` | Lists stock items, optionally filtered |
| `POST` | `/v1/orders/create` | `{ customerName, items: [{ flavorID, scoops }] }` | Creates an order (kept in memory until the process restarts) |
| `GET`  | `/v1/me` | — | The operator resolved from the `Authorization` header |
| `GET`  | `/v1/healthcheck` | — | Provider health (always `true` for the demo adapter) |

Every `/v1` route except `/v1/healthcheck` requires an operator token (see [Who may call what](#who-may-call-what)) and is **closed by default**: an unregistered plugin answers 401. To try the demo routes with `curl` or the standalone widget on your machine, set `WIDGET_AUTH_DISABLED="true"` in `apps/api/.env`. **Local development only:** it opens those routes to anyone, the API prints a `WidgetAuthDisabled` warning at boot, and the boot fails if it is set with `NODE_ENV=production` or on a registered plugin.

## MCP tools reference (demo)

The MCP endpoint exposes three tools that wrap the same use cases the HTTP routes call. Argument names match the HTTP body fields.

| Tool name | Description | Inputs |
|---|---|---|
| `flavor_search` | Search for ice cream flavors by name or category | `field` (`name` \| `category`), `value` |
| `stock_list` | List stock inventory items, optionally filtered by flavorID | `flavorID?` |
| `order_create` | Create a new ice cream order | `customerName`, `items[]` |

Every input field uses Zod `.describe(...)` so the Talqui agent (and any other MCP client) can understand what the field means without reading your code.

## Extending the boilerplate

### Replacing the demo domain

The Ice Cream Shop exists to make the wiring concrete. To turn this into your own plugin:

1. Decide what business actions your plugin should expose (e.g. "look up order", "create ticket", "list invoices").
2. Replace the **entities** in `src/@application/entities/` with your domain shapes.
3. Define the **abstract service** contract in `src/@application/services/<your-domain>/<YourDomain>Service.abstract.ts`.
4. Write the **InMemory** (or real) implementation alongside it.
5. Wire it through the **factory** in the same folder.
6. Replace the **use cases** in `src/@application/usecases/` with the business logic for each action.
7. Mirror the actions as **controllers** (`src/@infra/controllers/`) and **MCP tools** (`src/@infra/http/mcp/tools/`).
8. Register the controllers under `src/@infra/http/express/routes/` and the tools under `src/@infra/http/mcp/tools/index.ts`.
9. Delete the demo files once you no longer need them as reference.

The boilerplate is structured so that you can keep iterating tool-by-tool: each tool is a small file, each route is a small file, and each use case is a small file.

### Adding a new HTTP route

1. Create a controller at `src/@infra/controllers/<feature>/<Action>.controller.ts`. Implement `IController<TResponse>`, validate the request with Zod, run a use case, return `responseOk(...)`.
2. Wire it under `src/@infra/http/express/routes/<feature>/index.ts` with `adaptRoute(new YourController())`.
3. Mount the sub-router from `src/@infra/http/express/routes/index.ts` (e.g. `v1Router.use('/<feature>', buildYourFeatureRoutes())`).

The route adapter takes care of `req.params`, `req.body`, `req.query`, `req.headers`, the response status code, and error forwarding to the `catchError` middleware. You do not touch Express directly inside the controller.

### Adding a new MCP tool

1. Create the tool file at `src/@infra/http/mcp/tools/<feature>/<ToolName>.tool.ts`. Export a Zod `schema` (with `.describe()` on every field — the agent reads them) and a `handler` function returning `{ content: [{ type: 'text', text: '...' }] }`.
2. Register it in `src/@infra/http/mcp/tools/index.ts` with `router.register('<tool_name>', [], { description, inputSchema, handler })`.
3. Run `pnpm mcp:inspect` to confirm the tool appears and behaves correctly.

The `[]` second argument is a per-tool middleware chain for cross-cutting concerns (metrics, tenant resolution). Authentication is already done before any tool runs, by `requireMcpInvoke`.

The Talqui AI reads tool names, descriptions and results: after adding or renaming a tool nothing needs a "Sync" (tools are listed live), but the plugin must have been synced once since `mcp` was declared.

### Writing a real provider adapter

The in-memory adapter (`src/@infra/adapters/ice-cream-stock/IceCreamStockAdapter.InMemory.ts`) is intentionally trivial. For a real plugin you typically:

1. Create a new adapter alongside it (e.g. `IceCreamStockAdapter.HttpClient.ts`).
2. Inject the HTTP/database client through the constructor.
3. Map raw external payloads into your domain entities (use the `from(...)` factory on each entity).
4. Wire the new adapter through a new service implementation (`<Provider>IceCreamStockService extends IIceCreamStockService`).
5. Register the new implementation in the factory's `switch`, keyed by an env var of your own or by the connection settings (not by `PLUGIN_URN`).

### Adding a workflow step or chatbot block

1. Copy [`src/@infra/plugin/capabilities/StockCheck.capability.ts`](src/@infra/plugin/capabilities/StockCheck.capability.ts). Set a kebab-case `id`, the Zod `inputs` (with `.describe()`), the `outputs` (the branches the flow builder shows) and the `writes` (variables you set).
2. Implement `execute(ctx)`: call a use case and return `{ output, variables? }`. Throwing answers an error to the flow.
3. Add it to `chatbotBlocks` and/or `workflowSteps` in [`capabilities/index.ts`](src/@infra/plugin/capabilities/index.ts).
4. Restart, run `pnpm manifest:check`, and press **"Sync"** on the plugin in Talqui.

Once a flow uses a capability, do not change its `id`, and do not change inputs or outputs incompatibly under the same `version`.

### Who may call what

| Surface | Who is allowed | Enforced by |
|---|---|---|
| `/.talqui/*/execute` | Talqui Workflows and the Talqui chatbot, with an invoke token for this plugin and tenant | `src/@infra/plugin/invoke-guard.ts` |
| `/v1/*` (widget routes) | An operator of your tenant. The widget sends the operator token it received from Talqui (`p-token`) as `Authorization: Bearer`; the API resolves it at `${REST_API_ADDRESS}/whoami` (answer cached in memory for up to 60 s) and checks the tenant on every request | `src/@infra/http/express/middlewares/operator-auth.middleware.ts` |
| `/.well-known/talqui-plugin`, icon, health | Anyone (public by design) | — |
| `POST /mcp` | The Talqui AI agent / copilot and the public MCP gateway, with an invoke token for this plugin and tenant | `requireMcpInvoke` in `src/@infra/plugin/invoke-guard.ts` |

There is no implicit bypass: before registration the widget routes and `POST /mcp` answer 401 unless `WIDGET_AUTH_DISABLED="true"` / `MCP_AUTH_DISABLED="true"` is set (local development only).

Apply `requireOperator` to every new route the widget calls (see `src/@infra/http/express/routes/index.ts`). The operator is then available to controllers as `request.context.operator`.

## Folder structure

```
apps/api/
├── src/
│   ├── @application/                       # Domain layer (pure business logic)
│   │   ├── entities/                       # Domain models with `from(...)` factories
│   │   ├── errors/                         # base.ts + concrete domain errors
│   │   ├── services/
│   │   │   └── ice-cream-stock/            # Abstract service + concrete impls + factory
│   │   └── usecases/                       # One file per business action
│   ├── @infra/                             # Infrastructure (frameworks, adapters)
│   │   ├── adapters/                       # Real-world clients (HTTP, DB, in-memory…)
│   │   │   └── talquiAuthorization.ts      # OAuth client token for the Talqui platform
│   │   ├── controllers/                    # HTTP controllers (Zod validation here)
│   │   ├── http/
│   │   │   ├── express/routes/             # Express router definitions
│   │   │   ├── express/middlewares/        # Operator auth for the widget routes
│   │   │   └── mcp/tools/                  # MCP tool handlers
│   │   ├── plugin/                         # Talqui plugin surface
│   │   │   ├── manifest.ts                 # Manifest schema (local copy) + builder
│   │   │   ├── invoke-guard.ts             # Who may invoke a capability (security)
│   │   │   ├── router.ts                   # /.well-known, /.talqui/*, /widget
│   │   │   └── capabilities/               # Workflow steps and chatbot blocks
│   │   └── plugin-controller/              # SocketIO + REST bridge to Talqui RTM
│   ├── server/                             # Inline HTTP + MCP framework
│   │   ├── http-server.ts                  # Express factory + pipeline
│   │   ├── mcp-server.ts                   # MCP endpoint mount
│   │   ├── mcp-tools-router.ts             # Tool registration with middleware chain
│   │   ├── route-adapter.ts                # IController → Express handler
│   │   ├── health.ts                       # Health endpoints
│   │   ├── error-middleware.ts             # catchError + notFound + contextInjection
│   │   ├── responses.ts                    # responseOk / responseCreated helpers
│   │   └── types.ts                        # IController, IHttpRequest, IHealthCheck…
│   ├── scripts/manifest-check.ts           # pnpm manifest:check
│   ├── utils/
│   ├── plugin.config.ts                    # Plugin identity (slug, name, icon, widget)
│   └── index.ts                            # Entry point
├── public/icon.svg                         # Plugin icon served to Talqui
├── __tests__/                              # Jest test suite
├── mcp.json                                # MCP Inspector config (used by pnpm mcp:inspect)
├── .env.example                            # Template — copy to .env
├── Dockerfile                              # Production container (Node 24)
├── package.json
└── tsconfig.json
```

## Conventions and code style

- **Path alias:** `@/*` resolves to `src/*`. `tsc-alias` rewrites it for the production build; `tsx` handles it natively in dev.
- **Type separation:** never co-locate `export type` / `interface` declarations with execution code. Put types under an adjacent `@types/` folder (see existing examples).
- **Error names:** subclass `AccessError`, `ValidationError`, or `InfrastructureError` from `@/@application/errors/base`. Provide a deterministic `errorCode` and `statusCode`. The `catchError` helper handles serialization for both HTTP and MCP responses.
- **Zod first:** validate every external input (HTTP body + MCP arguments) at the boundary. Never trust callers.
- **Single responsibility:** controllers validate and orchestrate; use cases hold business rules; services talk to providers via adapters.
- **No `console.log` debugging in committed code.** Use scoped log prefixes (`[server]`, `[mcp]`, `[plugin]`) when intentional logs are needed.

## Error handling

Three base categories live in [`src/@application/errors/base.ts`](src/@application/errors/base.ts):

| Base class | Typical HTTP statuses | When to use |
|---|---|---|
| `AccessError` | 401, 403 | Authentication/authorization failures |
| `ValidationError` | 400, 404, 409, 422 | Client-side data problems |
| `InfrastructureError` | 500, 502, 503, 504 | Server-side / external dependency failures |

Concrete domain errors live in [`src/@application/errors/errors.ts`](src/@application/errors/errors.ts). Throw them anywhere in your code — `catchError` (called by both HTTP and MCP) serializes them into the standard `{ errors: [...] }` envelope. Unknown / unexpected errors collapse into `UnknownError` (HTTP 500) with the original cause logged to `console.error`.

## Logging

The boilerplate intentionally has **no structured logger**. All logs go through `console.log` / `console.warn` / `console.error` with short bracketed prefixes (`[server]`, `[mcp]`, `[plugin]`) so they're easy to grep.

**Never log a raw error object.** An axios error carries the request headers (your access token, or the client secret on a token request). Log `describeError(error)` from `src/utils/describeError.ts` instead, and never log request headers.

If you need structured logging (Pino, Winston, OpenTelemetry…), swap it in at `src/index.ts` and in the affected `server/*` files. Keep the change localized — controllers and use cases should not import a logger directly.

## Deployment

The [`Dockerfile`](Dockerfile) builds the API and the widget and runs `node dist/index.js` on port 9050. Build it **from the repository root** (the workspace lockfile lives there):

```bash
docker build -f apps/api/Dockerfile -t my-talqui-plugin .
docker run -p 9050:9050 --env-file apps/api/.env my-talqui-plugin
```

You can deploy it anywhere that runs Node 24+ containers. Talqui must reach it at a public **https** address on port **443** with a **DNS name**: see [Hosting requirements](../../README.md#hosting-requirements).

## Registering the plugin

The step-by-step guide, the tunnel setup for local tests, the failure reasons and the secret lifecycle are in the [root README](../../README.md#register-your-plugin).

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `EADDRINUSE :::9050` on startup | A previous run still holds the port | `lsof -ti :9050 \| xargs kill -9` then retry |
| MCP returns `Not Acceptable: Client must accept both application/json and text/event-stream` | Missing `Accept` header on the MCP request | Add `accept: application/json, text/event-stream` |
| `/v1/*` answers 401 before registration | Widget routes are closed by default | For local development set `WIDGET_AUTH_DISABLED="true"`; otherwise register the plugin |
| `[server] PluginNotRegistered` | Expected before registration | Register the plugin and paste the credentials block |
| `[server] Boot failed: Incomplete Talqui credentials, missing: …` | Part of the registration block is missing | Paste the whole block, or empty all five |
| `Talqui token request failed (status 401)` in `RtmAuthorizationFailed` / `PluginsAgentError` | Wrong or rotated secret, or the plugin is disabled | Rotate the secret in Talqui, paste the new block, restart |
| Workflows does not list your steps | The manifest served another URN when Talqui last read it | Restart with `PLUGIN_URN` set, then "Sync" |
| Invoke answers 403 `CapabilityTenantRejected` / `CapabilityAudienceRejected` | `PLUGIN_URN` is not the one Talqui assigned | Paste the block again |
| Widget shows ngrok's warning page, icon broken | ngrok free plan | Use a reserved domain or `cloudflared` |
| TypeScript build fails on `@/*` imports in production | Forgot to run `tsc-alias` | The `build` script already chains it — make sure you run `pnpm build`, not raw `tsc` |
| MCP Inspector cannot connect | API not running or wrong port | Start `pnpm dev` first, then `pnpm mcp:inspect` |
| MCP Inspector / curl gets 401 on `/mcp` | The endpoint is closed by default | Local development: set `MCP_AUTH_DISABLED="true"` |
| Your MCP tools do not appear to the Talqui AI | Not synced since `mcp` was declared, or the platform flag is off in your environment | "Sync" the plugin and check its MCP address on the plugin row; otherwise ask Talqui |

## License

[ISC](../../LICENSE) — the same license as the root project.

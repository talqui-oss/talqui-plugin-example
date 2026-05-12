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
  - [Adding HTTP authentication](#adding-http-authentication)
- [Folder structure](#folder-structure)
- [Conventions and code style](#conventions-and-code-style)
- [Error handling](#error-handling)
- [Logging](#logging)
- [Deployment](#deployment)
- [Submitting to Talqui homologation](#submitting-to-talqui-homologation)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Overview

This package is the only application in the [Talqui Plugin Boilerplate](../../README.md) monorepo. It is a standalone Node.js / TypeScript backend that exposes:

- **REST endpoints** under `/v1/*` for direct integration calls.
- **An MCP (Model Context Protocol) endpoint** at `POST /mcp` for the Talqui virtual AI agent and any other MCP-compatible client.
- **An optional SocketIO + REST bridge** to the **Talqui Core RTM channel** for plugin registration.

It ships with a complete **Ice Cream Shop demo** so you can run it the moment you clone the repo and see exactly how to wire your own domain in afterwards.

## What you get out of the box

- ✅ Express 5 HTTP server with helmet, CORS, JSON parsing, and a JSON error envelope already configured
- ✅ MCP server with stateless transport, tool registration, and centralized error handling
- ✅ Clean-architecture skeleton (entities · use cases · abstract services · adapters · controllers)
- ✅ Zod validation on every controller and tool input
- ✅ Hierarchical domain errors (`AccessError` · `ValidationError` · `InfrastructureError`)
- ✅ Optional Talqui Core RTM registration via the Plugin Controller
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

### Plugin Controller (Talqui RTM)

When `PLUGIN_ID` and `RTM_API_ADDRESS` are set, [`src/@infra/plugin-controller/index.ts`](src/@infra/plugin-controller/index.ts) opens a SocketIO connection to the **Talqui Core RTM** channel using the credentials Talqui provides when you sign your plugin up.

The Plugin Controller:

- Authenticates as a plugin (`Authorization: Plugin <base64(pluginID:pluginToken)>`).
- Polls `/services/plugin/<PLUGIN_ID>/connections/` periodically (configurable via `POOLING_INTERVAL`).
- Emits `plugin:connect:tenants` / `plugin:disconnect:tenants` events to keep the Talqui Core in sync with which tenants are using your plugin.
- Exposes `Plugin.getConnection({ tenantID })` so your own code can look up the active connection settings for a tenant.

If you do not need the RTM bridge yet (e.g. while developing locally), leave the env vars empty and the API will log a warning and skip the connection. The HTTP and MCP surfaces still work.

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

# Demo HTTP routes
curl -X POST http://localhost:9050/v1/flavors/search \
  -H 'content-type: application/json' \
  -d '{"field":"name","value":"choc"}'

# MCP tool catalog
curl -X POST http://localhost:9050/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -H 'mcp-protocol-version: 2024-11-05' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Environment configuration

`apps/api/.env` is loaded at startup via `dotenv/config` (see `src/index.ts:1`). All variables are optional — if a credential is missing, the API logs a warning and continues running without that capability.

| Variable | Purpose | Required? | Default |
|---|---|---|---|
| `NODE_ENV` | Runtime mode | optional | `development` |
| `PORT` | HTTP port for the Express + MCP server | optional | `9050` |
| `RTM_API_ADDRESS` | SocketIO endpoint of the Talqui Core RTM | required for RTM | — |
| `REST_API_ADDRESS` | REST endpoint of the Talqui Core | required for RTM | — |
| `PLUGIN_ID` | Plugin identifier provided by Talqui | required for RTM | — |
| `PLUGIN_TOKEN` | Plugin secret provided by Talqui | required for RTM | — |
| `PLUGIN_URN` | URN used to dispatch the right provider in the factory | required for RTM | — |
| `POOLING_INTERVAL` | Tenant-connection refresh interval (ms) | optional | `60000` |

> ⚠️ **Never commit `.env`**. The `.gitignore` already excludes it; double-check before opening a PR.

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

**Always run the inspector before sending your endpoint to Talqui.** The homologation team will perform the same tool-by-tool validation, and any tool that fails their checks blocks the plugin from being released.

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
| `GET`  | `/v1/healthcheck` | — | Provider health (always `true` for the demo adapter) |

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

The `[]` second argument is the middleware chain. The boilerplate ships without any middleware for simplicity; add your own when you need cross-cutting concerns like authentication, metrics, or tenant resolution.

### Writing a real provider adapter

The in-memory adapter (`src/@infra/adapters/ice-cream-stock/IceCreamStockAdapter.InMemory.ts`) is intentionally trivial. For a real plugin you typically:

1. Create a new adapter alongside it (e.g. `IceCreamStockAdapter.HttpClient.ts`).
2. Inject the HTTP/database client through the constructor.
3. Map raw external payloads into your domain entities (use the `from(...)` factory on each entity).
4. Wire the new adapter through a new service implementation (`<Provider>IceCreamStockService extends IIceCreamStockService`).
5. Register the new implementation in the factory's `switch`, keyed by `PLUGIN_URN`.

### Adding HTTP authentication

This boilerplate ships **without** HTTP authentication middleware so the demo runs out of the box. For production, add one. A minimal example:

```ts
// apps/api/src/@infra/http/express/middlewares/require-token.ts
import { Request, Response, NextFunction } from 'express';

export const requireToken = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token || token !== process.env.PLUGIN_INCOMING_TOKEN) {
    return res.status(401).json({ errors: [{ statusCode: 401, error: 'UnauthorizedError', error_code: 1003, message: 'Invalid token.' }] });
  }
  next();
};
```

Wire it inside `HttpServer.init({ extraMiddlewares: [requireToken] })`. For MCP, add a middleware to the `ToolsRouter` chain in `src/@infra/http/mcp/tools/index.ts`.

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
│   │   ├── controllers/                    # HTTP controllers (Zod validation here)
│   │   ├── http/
│   │   │   ├── express/routes/             # Express router definitions
│   │   │   └── mcp/tools/                  # MCP tool handlers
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
│   ├── utils/
│   └── index.ts                            # Entry point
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

If you need structured logging (Pino, Winston, OpenTelemetry…), swap it in at `src/index.ts` and in the affected `server/*` files. Keep the change localized — controllers and use cases should not import a logger directly.

## Deployment

The repo ships with a minimal [`Dockerfile`](Dockerfile) that builds the app and runs `node dist/index.js`. A typical deployment flow:

```bash
docker build -t my-talqui-plugin .
docker run -p 9050:9050 --env-file apps/api/.env my-talqui-plugin
```

You can deploy it anywhere that runs Node 24+ containers — AWS ECS/Fargate, Google Cloud Run, Azure Container Apps, Fly.io, Railway, Render, a Kubernetes cluster, a plain VPS, etc. The only operational requirements are:

- A public HTTPS URL that Talqui can reach (TLS is required for production).
- The env vars listed in the [Environment configuration](#environment-configuration) section.

## Submitting to Talqui homologation

1. Replace the demo domain with your real business logic.
2. Validate every tool with `pnpm mcp:inspect` and every HTTP route with `curl` / Postman / Insomnia.
3. Build a production image, deploy it to your infrastructure, and confirm the public URL is reachable over HTTPS.
4. Contact the Talqui homologation team with:
   - The public MCP endpoint URL (e.g. `https://my-plugin.example.com/mcp`).
   - Any authentication credentials the plugin requires.
   - A short description of every tool and route, including example inputs/outputs.
5. The Talqui team validates every tool end-to-end against the procedure runner. Tools that pass become available inside the Talqui platform's procedure editor and to the virtual AI agent.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `EADDRINUSE :::9050` on startup | A previous run still holds the port | `lsof -ti :9050 \| xargs kill -9` then retry |
| MCP returns `Not Acceptable: Client must accept both application/json and text/event-stream` | Missing `Accept` header on the MCP request | Add `accept: application/json, text/event-stream` |
| `[server] PLUGIN_ID or RTM_API_ADDRESS not set — skipping Talqui RTM connection.` | Expected during local dev | Fill in the env vars when you're ready to integrate with Talqui |
| TypeScript build fails on `@/*` imports in production | Forgot to run `tsc-alias` | The `build` script already chains it — make sure you run `pnpm build`, not raw `tsc` |
| MCP Inspector cannot connect | API not running or wrong port | Start `pnpm dev` first, then `pnpm mcp:inspect` |

## License

[ISC](../../LICENSE) — the same license as the root project.

# AGENTS.md - Plugin API

This API exposes functionality through both **Express HTTP Routes** and an **MCP (Model Context Protocol) Server**.

> Detailed implementation guides are split into nested `AGENTS.md` files by layer. Read only the one your task touches:
> - **Domain / business logic** → [`src/@application/AGENTS.md`](src/@application/AGENTS.md)
> - **Frameworks / HTTP / MCP / adapters** → [`src/@infra/AGENTS.md`](src/@infra/AGENTS.md)
>
> The end-user developer documentation lives in [`README.md`](README.md). This file is for AI coding assistants and contributors editing the source — keep it about *how the code is laid out*, not *how to use the boilerplate*.

---

## 🏗️ Context: What this API does

The Plugin API is the backend of a Talqui plugin — the customer-owned service Talqui talks to when the platform needs to read information or perform an action your business owns.

It has three surfaces:

- **HTTP REST** under `/v1/*` — usable by any HTTP client.
- **MCP** at `POST /mcp` — discovered by the Talqui virtual AI agent through `tools/list`; every tool you register becomes a building block in the procedure editor.
- **Talqui RTM bridge** (optional) — a SocketIO + REST connection to the Talqui Core RTM channel, opened only when `PLUGIN_ID` / `RTM_API_ADDRESS` are set.

### System Correlation
```mermaid
graph LR
    subgraph Talqui Platform
        Core[Talqui Core REST]
        Agent[Virtual AI Agent]
        RTM[Talqui Core RTM]
    end

    subgraph Plugin API
        API[Express + MCP Server]
    end

    subgraph External
        EXT[Your DB / CRM / ERP / 3rd-party API]
    end

    Agent -->|MCP tools/list, tools/call| API
    Core -->|HTTP REST| API
    API <-.->|SocketIO + REST polling| RTM
    API --> EXT
```

- **MCP tools** are how the AI agent calls your plugin during attendances.
- **HTTP routes** are how anything else (Talqui Core, integration scripts, embedded UIs) calls your plugin.
- **Plugin Controller** keeps the tenant→connection map in sync with Talqui Core when the RTM credentials are present.
- **No auth middleware** ships in the box — add your own when you go to production (see the README for an example).

---

## 📂 Folder Structure

```
src/
├── server/                    # Inline HTTP + MCP framework (no Talqui internals)
│   ├── http-server.ts         # Express factory + middleware pipeline
│   ├── mcp-server.ts          # MCP endpoint mounted on Express
│   ├── mcp-tools-router.ts    # Tool registration with middleware chain
│   ├── route-adapter.ts       # IController → Express handler
│   ├── health.ts              # /, /healthz, /healthcheck
│   ├── error-middleware.ts    # catchError + notFound + contextInjection
│   ├── responses.ts           # responseOk / responseCreated helpers
│   └── types.ts               # IController, IHttpRequest, IHealthCheck, …
├── @application/              # → READ src/@application/AGENTS.md
│   ├── entities/              # Domain models with `from(...)` factories
│   ├── errors/                # base.ts + concrete domain errors
│   ├── services/              # Abstract services + provider factories
│   └── usecases/              # Business logic (one file per action)
├── @infra/                    # → READ src/@infra/AGENTS.md
│   ├── adapters/              # External-system clients (in-memory demo)
│   ├── controllers/           # HTTP controllers (Zod validation)
│   ├── http/                  # Express routes + MCP tool registrations
│   └── plugin-controller/     # Talqui RTM bridge
├── utils/
└── index.ts                   # Entry point (dotenv + server bootstrap)
```

## Configuration

`.env` is loaded at startup via `dotenv/config`. Every variable is optional — when a credential is missing the server logs a warning and continues running without that capability.

| Var | Purpose |
|-----|---------|
| `PORT` | HTTP port (default `9050`) |
| `NODE_ENV` | `development` / `production` |
| `RTM_API_ADDRESS` | Talqui Core RTM endpoint (provided when subscribing) |
| `REST_API_ADDRESS` | Talqui Core REST endpoint |
| `PLUGIN_ID` / `PLUGIN_TOKEN` / `PLUGIN_URN` | Plugin credentials (provided) |
| `POOLING_INTERVAL` | RTM polling interval in ms (default `60000`) |

## 🚨 Code Style Non-Negotiables

- **Logging:** `console.log` / `console.warn` / `console.error` with bracketed prefixes (`[server]`, `[mcp]`, `[plugin]`). No structured logger by design — swap one in if you need it.
- **Type separation:** never co-locate `export type` declarations with execution code. Put types under an adjacent `@types/` folder.
- **No internal Talqui imports:** the project must keep installing from the public npm registry only.
- **Zod first:** validate every external input (HTTP body + MCP arguments) at the boundary.
- **Path alias `@/*`:** resolves to `src/*` via `tsconfig.json` (handled by `tsx` in dev and `tsc-alias` in production builds).

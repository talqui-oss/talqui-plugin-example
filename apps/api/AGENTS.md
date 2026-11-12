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

It has four surfaces:

- **Talqui plugin routes** (`src/@infra/plugin/router.ts`, mounted before `helmet()`): `GET /.well-known/talqui-plugin` (discovery manifest), `GET /.talqui/assets/icon.svg`, `POST /.talqui/install-hooks/pre`, `POST /.talqui/:kind/:id/execute` (capabilities), `GET /widget/*` (the widget build).
- **HTTP REST** under `/v1/*` — called by the sidebar widget; every route except `/v1/healthcheck` goes through `requireOperator`, closed by default (401 while unregistered).
- **MCP** at `POST /mcp` — declared in the manifest as `mcp: { path: '/mcp' }` (root field, sibling of `install`; set in `src/plugin.config.ts`) and guarded by `requireMcpInvoke` from the invoke guard, passed as `auth` to `registerMcpServer`. Closed by default (401 while unregistered); `GET` stays 405 and `OPTIONS` open.
- **Talqui RTM bridge** — SocketIO + REST to the platform, started only when the plugin is registered (`hasPlatformCredential()`).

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

    Core -->|manifest read, capability invokes| API
    Agent -->|POST /mcp, invoke token| API
    API <-->|SocketIO + REST, OAuth client token| RTM
    API --> EXT
```

- **Registration** is self-service: the customer gives Talqui the manifest URL and gets back the `.env` block (`PLUGIN_ID`, `PLUGIN_URN`, `AUTH_URL`, `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET`). There is no `PLUGIN_TOKEN` for new plugins; the legacy `Plugin` scheme is used only when `PLUGIN_TOKEN` is set.
- **Outbound credential** lives in one file, `@infra/adapters/talquiAuthorization.ts` (`client_credentials` token: cache, renewal, single-flight, one retry on 401).
- **Inbound invokes** (capabilities and `POST /mcp`) are authorized in one file, `@infra/plugin/invoke-guard.ts`. It is a hand-kept mirror of Talqui's internal SDK and MCP server package (versions in its header): keep the rule order and log names, fail closed, never add a bypass.
- **Plugin Controller** keeps the tenant→connection map in sync and re-emits socket events.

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
│   ├── adapters/              # External-system clients (in-memory demo) + talquiAuthorization.ts
│   ├── controllers/           # HTTP controllers (Zod validation)
│   ├── http/                  # Express routes + middlewares + MCP tool registrations
│   ├── plugin/                # Manifest (schema copy + builder), invoke guard, router, capabilities/
│   └── plugin-controller/     # Talqui RTM bridge
├── scripts/manifest-check.ts  # `pnpm manifest:check [url]`
├── utils/                     # describeError.ts is the only way to log an error; identityCache.ts caches token identities; authOptOut.ts validates the dev opt-outs
├── plugin.config.ts           # Plugin identity served in the manifest
└── index.ts                   # Entry point (dotenv + server bootstrap)
public/icon.svg                # Plugin icon (served at /.talqui/assets/icon.svg)
```

## Configuration

`.env` is loaded at startup via `dotenv/config`. No credential set = unregistered (manifest + demo, one `PluginNotRegistered` warning, no socket). A partial credential set, `WIDGET_AUTH_DISABLED` or `MCP_AUTH_DISABLED` in production or on a registered plugin, or a `PUBLIC_URL` / `plugin.config.ts` the manifest schema refuses, stops the boot with `[server] Boot failed: …`.

| Var | Purpose |
|-----|---------|
| `PORT` | HTTP port (default `9050`) |
| `NODE_ENV` | `development` / `production` |
| `PUBLIC_URL` | Public https origin; gives `surfaces.widget` = `<PUBLIC_URL>/widget/` |
| `RTM_API_ADDRESS` / `REST_API_ADDRESS` | Talqui RTM and core REST endpoints (required once registered) |
| `PLUGIN_ID` / `PLUGIN_URN` / `AUTH_URL` / `AUTH_CLIENT_ID` / `AUTH_CLIENT_SECRET` | The registration block, all or none. `PLUGIN_URN` (`urn:talqui:<slug>:<major>:<tenantID>`) is the assigned identity: served in the manifest, checked by the invoke guard, never a provider key |
| `PLUGIN_TOKEN` | Legacy plugins only; switches the outbound credential to the `Plugin` scheme |
| `POOLING_INTERVAL` | RTM polling interval in ms (default `60000`) |
| `WIDGET_AUTH_DISABLED` / `MCP_AUTH_DISABLED` | Local development only: `true` skips `requireOperator` / `requireMcpInvoke`. Boot fails if set in production or on a registered plugin (`src/utils/authOptOut.ts`) |

## 🚨 Code Style Non-Negotiables

- **Logging:** `console.log` / `console.warn` / `console.error` with bracketed prefixes (`[server]`, `[mcp]`, `[plugin]`, `[talqui]`) followed by a PascalCase state name. No structured logger by design — swap one in if you need it.
- **No secrets in logs:** never log a raw error, request headers, a token or the client secret. Pass errors through `describeError()`.
- **No unit tests yet** for the credential module and the invoke guard: verify by running against a local fake of the auth service (token, introspection) and `/whoami`.
- **Type separation:** never co-locate `export type` declarations with execution code. Put types under an adjacent `@types/` folder.
- **No internal Talqui imports:** the project must keep installing from the public npm registry only.
- **Zod first:** validate every external input (HTTP body + MCP arguments) at the boundary.
- **Path alias `@/*`:** resolves to `src/*` via `tsconfig.json` (handled by `tsx` in dev and `tsc-alias` in production builds).

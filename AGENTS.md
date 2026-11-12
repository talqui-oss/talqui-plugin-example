# AGENTS.md — Root Guide

Architectural map for the **Talqui Plugin Boilerplate** monorepo. This file is the entry point for AI coding assistants and human contributors who need to understand the codebase before touching it.

> Nested `AGENTS.md` files live next to the code they describe. Read only the ones relevant to your task.
>
> - **API** → [`apps/api/AGENTS.md`](apps/api/AGENTS.md)
>   - Domain/business logic → [`apps/api/src/@application/AGENTS.md`](apps/api/src/@application/AGENTS.md)
>   - Infrastructure/HTTP/MCP → [`apps/api/src/@infra/AGENTS.md`](apps/api/src/@infra/AGENTS.md)
> - **Widget** (sidebar UI) → [`apps/widget/AGENTS.md`](apps/widget/AGENTS.md)

---

## What this repository ships

Two apps:

- **[`apps/api/`](apps/api/)** — the plugin backend:
  1. **Talqui plugin routes** — the discovery manifest (`/.well-known/talqui-plugin`) a customer registers the plugin with, and the guarded capability routes (`/.talqui/<kind>/<id>/execute`) Talqui Workflows and the chatbot invoke.
  2. **Express HTTP server** — REST routes under `/v1` the sidebar widget calls (operator-authenticated).
  3. **MCP (Model Context Protocol) server** — `POST /mcp`, declared in the manifest (`mcp.path`, same origin) and called by the Talqui AI agent / copilot and the public MCP gateway with the per-plugin invoke token. Behind a platform flag Talqui turns on per environment.

  Once registered (the `.env` block: `PLUGIN_ID`, `PLUGIN_URN`, `AUTH_URL`, `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET`), the API authenticates to Talqui as an **OAuth client** (`client_credentials`) and opens a **SocketIO + REST connection** to receive the tenant's events. With no credential it runs "unregistered": manifest and demo only.

- **[`apps/widget/`](apps/widget/)** — an optional **operator sidebar UI** (Vue 3 + Vite) that Talqui embeds as an iframe next to a conversation. It consumes the Plugin API end-to-end (lists flavors + stock, and creates orders through a `modal:show` popup) to demonstrate both reads and writes. It is fully self-contained: it is built with `base: /widget/` and served by the API under that path (the `surfaces.widget` address of the manifest); the widget ⇄ host communication is a small event dialogue in `apps/widget/src/utils/pluginBridge.ts` (plain `window.postMessage`, no private packages), requests use plain `axios` in Pinia stores, and the UI uses **shadcn-vue + Tailwind + Lucide** instead of the private design system.

## System diagram

```mermaid
graph LR
  subgraph Talqui Platform
    Core[Talqui Core API]
    Agent[Virtual AI Agent]
    RTM[Talqui Core RTM]
  end

  subgraph Your Infrastructure
    Plugin[apps/api/<br/>Express + MCP]
    External[Your DB / CRM / ERP /<br/>marketplace APIs]
  end

  Core -->|GET /.well-known/talqui-plugin at registration| Plugin
  Core -->|POST /.talqui/.../execute, invoke token| Plugin
  Agent -->|POST /mcp, invoke token| Plugin
  Plugin <-->|SocketIO + REST, OAuth client token| RTM
  Plugin --> External
```

- **Capabilities** (workflow steps, chatbot blocks) are declared in `apps/api/src/@infra/plugin/capabilities/` and published in the manifest.
- **Widget routes (`/v1`)** require an operator of the plugin's tenant.
- **RTM bridge** starts only when the plugin is registered; a partial credential set fails the boot.
- **MCP** (`POST /mcp`) is closed by default like the widget routes: 401 unless the invoke guard accepts the caller. Local opt-outs are `MCP_AUTH_DISABLED` / `WIDGET_AUTH_DISABLED` (boot fails in production or when registered).

## Folder layout

```
talqui-plugin-boilerplate/
├── apps/
│   ├── api/                  # The plugin backend (Express + MCP)
│   └── widget/               # Optional sidebar UI (Vue 3 + Vite, iframe-embedded)
├── packages/
│   └── eslint-config-custom/ # Shared ESLint preset
├── turbo.json                # Turborepo task pipelines
├── pnpm-workspace.yaml       # pnpm workspace declaration
└── README.md                 # Public-facing overview
```

## Next steps for agents

| If your task involves… | Read this next |
|---|---|
| Anything inside the API source | [`apps/api/AGENTS.md`](apps/api/AGENTS.md) |
| Domain logic, use cases, entities, services | [`apps/api/src/@application/AGENTS.md`](apps/api/src/@application/AGENTS.md) |
| HTTP routes, controllers, MCP tools, Plugin Controller, manifest, capabilities, invoke guard, Talqui credential | [`apps/api/src/@infra/AGENTS.md`](apps/api/src/@infra/AGENTS.md) |
| Operational developer guide (dev server, inspector, deployment) | [`apps/api/README.md`](apps/api/README.md) |
| The sidebar widget UI (Vue, bridge, HTTP, components) | [`apps/widget/AGENTS.md`](apps/widget/AGENTS.md) |

## Conventions

- **Package manager:** `pnpm` (declared in `packageManager`). Use `pnpm dev`, `pnpm build`, `pnpm lint` at the root — Turborepo fans them out.
- **Node:** `>= 24` (see [`.nvmrc`](.nvmrc)).
- **Checks:** `pnpm build`, `pnpm lint`, and `pnpm manifest:check` with the API running. Docker builds from the repo root: `docker build -f apps/api/Dockerfile .`.
- **Logging:** `console.log` / `console.warn` / `console.error`. There is no structured logger by design — swap one in if you need it.
- **Path alias:** `@/*` → `src/*` inside both `apps/api` and `apps/widget`.
- **Secrets in logs:** never log a raw error (axios errors carry `Authorization`), request headers, a token or the client secret. Use `describeError` (`apps/api/src/utils/describeError.ts`).
- **Public release rules:** do not commit `.env` files, do not use real tenant IDs, plugin IDs, client IDs or internal hostnames in examples, do not embed Talqui credentials, do not depend on private Talqui registries. Anything that compiles against `pnpm install` from the public npm registry is fair game.

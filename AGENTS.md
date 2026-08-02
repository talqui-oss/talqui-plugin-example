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

- **[`apps/api/`](apps/api/)** — the plugin backend, talking to Talqui through two interfaces:
  1. **Express HTTP server** — REST routes any system (the Talqui platform, embedded UIs, or your own consumers) can call.
  2. **MCP (Model Context Protocol) server** — tools the Talqui virtual AI agent discovers and invokes during attendance procedures.

  The API also opens an optional **SocketIO + REST connection to the Talqui Core RTM channel** so the plugin can be registered against tenants once Talqui hands the user a `PLUGIN_ID` / `PLUGIN_TOKEN`.

- **[`apps/widget/`](apps/widget/)** — an optional **operator sidebar UI** (Vue 3 + Vite) that Talqui embeds as an iframe next to a conversation. It consumes the Plugin API end-to-end (lists flavors + stock, and creates orders through a `modal:show` popup) to demonstrate both reads and writes. It is fully self-contained: the widget ⇄ host communication is a small event dialogue in `apps/widget/src/utils/pluginBridge.ts` (plain `window.postMessage`, no private packages), requests use plain `axios` in Pinia stores, and the UI uses **shadcn-vue + Tailwind + Lucide** instead of the private design system.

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

  Agent -->|MCP tools/list, tools/call| Plugin
  Core -->|HTTP REST| Plugin
  Plugin <-.->|SocketIO + REST polling| RTM
  Plugin --> External
```

- **Tools (MCP)** become available inside the Talqui procedure editor and to the virtual agent.
- **Routes (HTTP)** are reachable from any client that knows the public URL.
- **RTM bridge** is opt-in; without `PLUGIN_ID` and `RTM_API_ADDRESS` configured, the API still serves HTTP and MCP locally.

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
| HTTP routes, controllers, MCP tools, Plugin Controller | [`apps/api/src/@infra/AGENTS.md`](apps/api/src/@infra/AGENTS.md) |
| Operational developer guide (dev server, inspector, deployment) | [`apps/api/README.md`](apps/api/README.md) |
| The sidebar widget UI (Vue, bridge, HTTP, components) | [`apps/widget/AGENTS.md`](apps/widget/AGENTS.md) |

## Conventions

- **Package manager:** `pnpm` (declared in `packageManager`). Use `pnpm dev`, `pnpm build`, `pnpm lint` at the root — Turborepo fans them out.
- **Node:** `>= 24` (see [`.nvmrc`](.nvmrc)).
- **Logging:** `console.log` / `console.warn` / `console.error`. There is no structured logger by design — swap one in if you need it.
- **Path alias:** `@/*` → `src/*` inside both `apps/api` and `apps/widget`.
- **Public release rules:** do not commit `.env` files, do not embed Talqui credentials, do not depend on private Talqui registries. Anything that compiles against `pnpm install` from the public npm registry is fair game.

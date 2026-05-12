# AGENTS.md — Root Guide

Architectural map for the **Talqui Plugin Boilerplate** monorepo. This file is the entry point for AI coding assistants and human contributors who need to understand the codebase before touching it.

> Nested `AGENTS.md` files live next to the code they describe. Read only the ones relevant to your task.
>
> - **API** → [`apps/api/AGENTS.md`](apps/api/AGENTS.md)
>   - Domain/business logic → [`apps/api/src/@application/AGENTS.md`](apps/api/src/@application/AGENTS.md)
>   - Infrastructure/HTTP/MCP → [`apps/api/src/@infra/AGENTS.md`](apps/api/src/@infra/AGENTS.md)

---

## What this repository ships

A single deployable plugin in [`apps/api/`](apps/api/) that talks to Talqui through two interfaces:

1. **Express HTTP server** — REST routes any system (the Talqui platform, embedded UIs, or your own consumers) can call.
2. **MCP (Model Context Protocol) server** — tools that the Talqui virtual AI agent discovers and invokes during attendance procedures.

The API also opens an optional **SocketIO + REST connection to the Talqui Core RTM channel** so the plugin can be registered against tenants once Talqui hands the user a `PLUGIN_ID` / `PLUGIN_TOKEN`.

There is no widget, no settings frontend, no shared design system — this boilerplate is focused on the backend bridge. Adding UI components later is out of scope for this repository.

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
│   └── api/                  # The plugin (Express + MCP)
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

## Conventions

- **Package manager:** `pnpm` (declared in `packageManager`). Use `pnpm dev`, `pnpm build`, `pnpm lint` at the root — Turborepo fans them out.
- **Node:** `>= 24` (see [`.nvmrc`](.nvmrc)).
- **Logging:** `console.log` / `console.warn` / `console.error`. There is no structured logger by design — swap one in if you need it.
- **Path alias:** `@/*` → `src/*` inside `apps/api`.
- **Public release rules:** do not commit `.env` files, do not embed Talqui credentials, do not depend on private Talqui registries. Anything that compiles against `pnpm install` from the public npm registry is fair game.

# API Infrastructure Layer - Guidelines

This folder (`src/@infra`) contains the **Frameworks, Delivery Mechanisms, and External Communications** of the Talqui Plugin API.

> **Context**: The Infrastructure Layer handles Express routing, MCP Tools, HTTP Controllers, and outward clients. It depends on `@application` for business logic but `@application` does not depend on it.

## Folder Structure

```
src/@infra/
├── adapters/
│   ├── module-name/
│   │   └── ModuleAdapter.<Provider>.ts # Low-level client (in-memory demo or your HTTP client)
├── controllers/                        # HTTP API handlers
│   ├── @types/
│   └── module-name/
│       └── Action.controller.ts
├── http/
│   ├── express/
│   │   └── routes/                     # Express Router definitions
│   └── mcp/
│       └── tools/                      # MCP Tool handlers
│           ├── index.ts                # Tool registration
│           └── module-name/
│               └── Action.tool.ts
└── plugin-controller/                  # SocketIO + REST registration with Talqui Core RTM
```

## Controllers

Controllers live in `@infra/controllers/` and handle:
1. **Zod validation** of request input.
2. **Factory call** to create the correct abstract service.
3. **Use case execution** utilizing the abstract service.
4. **Response formatting** using helpers from `@/server/responses` (`responseOk`, `responseCreated`).

## Adapters (Low-Level Clients)

Adapters handle whatever your real backend is (HTTP, DB, message bus). The shipped boilerplate replaces this with an in-memory adapter so the project runs without external dependencies.

When you wire a real provider:
- Keep raw provider types confined to the adapter.
- Have the Service map raw adapter responses through entity factories.

## MCP Tools

Tools live in `@infra/http/mcp/tools/` and consist of:
1. A **Zod schema** with `.describe()` on every field (essential for AI Agents).
2. A **handler function** that creates the service via factory and executes the Use Case.

They are registered via `ToolsRouter` (from `@/server/mcp-tools-router`) and use the `withConnection` middleware to resolve the tenant's plugin connection from the Plugin Controller.

## Plugin Controller

`@infra/plugin-controller/` keeps the SocketIO + REST connection to Talqui Core that registers this plugin's tenants. It's optional — leave the `PLUGIN_*` / `RTM_*` env vars empty and the server still boots; you just won't receive tenant connection events.

## Error Handling

Uses a hierarchical class-based system defined locally in `@application/errors/base.ts`:
- **AccessError** (401, 403)
- **ValidationError** (400, 404, 409, 422)
- **InfrastructureError** (500, 502, 503, 504)

All concrete errors are defined in `src/@application/errors/errors.ts`. Throw these directly from Controllers or Use Cases — the `catchError` middleware in `src/server/error-middleware.ts` serializes them.

## Type Separation Rule

Do not put `export type` in logic files. Always place them in a parallel `@types/` folder.

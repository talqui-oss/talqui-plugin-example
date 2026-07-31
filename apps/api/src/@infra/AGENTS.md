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

### Never use `.optional()` / `.default()` / `.record()` / `z.unknown()` / `z.any()` / nested `z.object()` in a tool schema

OpenAI's strict function-calling mode requires **every** property of a tool's JSON Schema to be listed in `required`. `z.optional()` and `z.default()` both drop the field from `required`, silently breaking that contract. It also requires **`additionalProperties: false` on every single object** and a `type` key on every schema node — which rules out any dynamic/arbitrary-key object entirely. `z.record()`, `z.object({}).catchall(...)`, `z.unknown()`, and `z.any()` all produce a schema that violates one of these (a `propertyNames` keyword strict mode rejects outright, a non-`false` `additionalProperties`, or a typeless `{}` node). **There is no JSON-Schema-shape workaround for a "free-form key/value map" in strict mode — full stop.** ESLint enforces all of this as an **error** on `**/apps/api/src/@infra/http/mcp/tools/**/*.tool.ts`.

Instead:
- Optional semantics: `z.string().describe('... (Optional Field, send "" for empty)')` (required field, documented as optional)
- Default semantics: `z.enum([...]).describe('... (Default value: "note")')` (required field, documented default)
- Arbitrary key/value data, whether a "map" (CRM custom fields) or a "list of pairs" (order items): `z.string()` documented as a simple `"key: value"` list, **one pair per line, no JSON** — models are more reliable at producing this than correctly escaped/nested JSON inside a string. Parse it in the handler with `parseKeyValueLines()` (`src/utils/parseKeyValueLines.ts`) and throw a `ValidationError` subclass if it doesn't parse. See `OpportunityCreate.tool.ts` in `talqui-plugin-crms` (`customFields` + `InvalidCustomFieldsError`) and `OrderCreate.tool.ts` here (`items` as `"flavorID: scoops"` lines + `InvalidOrderItemsError`) for reference implementations.
- Nested objects in general: don't, not even a fixed-shape one inside an array (e.g. `z.array(z.object({...}))`). Only the top-level `z.object({...})` that defines the whole tool schema is allowed — no exceptions, even for schemas that would themselves be strict-mode-valid in isolation.

`ToolsRouter`'s `normalizeOpenAiSafeSchema()` (`@/server/normalizeOpenAiSafeSchema`) tolerates `.optional()`/`.default()`/`.record()` as a defensive safety net, auto-rewriting them at registration time. Note the `.record()` rewrite is only a **partial** mitigation — it clears the `propertyNames` rejection but still can't produce `additionalProperties: false`, so it doesn't make the schema fully compliant on its own. The router does **not** cover `z.unknown()`/`z.any()`/nested `z.object()` at all — these are lint-only with no runtime fallback. Tool authors should never rely on any of these safety nets; write schemas the safe way from the start.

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

# API Infrastructure Layer - Guidelines

This folder (`src/@infra`) contains the **Frameworks, Delivery Mechanisms, and External Communications** of the Talqui Plugin API.

> **Context**: The Infrastructure Layer handles Express routing, MCP Tools, HTTP Controllers, and outward clients. It depends on `@application` for business logic but `@application` does not depend on it.

## Folder Structure

```
src/@infra/
├── adapters/
│   ├── talquiAuthorization.ts          # The plugin's credential towards Talqui (OAuth client token)
│   ├── module-name/
│   │   └── ModuleAdapter.<Provider>.ts # Low-level client (in-memory demo or your HTTP client)
├── controllers/                        # HTTP API handlers
│   ├── @types/
│   └── module-name/
│       └── Action.controller.ts
├── http/
│   ├── express/
│   │   ├── middlewares/                # operator-auth.middleware.ts (widget routes)
│   │   └── routes/                     # Express Router definitions
│   └── mcp/
│       └── tools/                      # MCP Tool handlers
│           ├── index.ts                # Tool registration
│           └── module-name/
│               └── Action.tool.ts
├── plugin/                             # What Talqui itself calls
│   ├── manifest.ts                     # Manifest zod schema (local copy of the SDK's) + buildManifest + hashOf
│   ├── invoke-guard.ts                 # SECURITY: who may invoke a capability
│   ├── router.ts                       # /.well-known/talqui-plugin, /.talqui/*, /widget (before helmet)
│   ├── capabilities/                   # index.ts (the list) + one <Name>.capability.ts each
│   └── @types/plugin.types.ts
└── plugin-controller/                  # SocketIO + REST bridge to the Talqui platform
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

They are registered via `ToolsRouter` (from `@/server/mcp-tools-router`). Authentication happens before any tool runs (`requireMcpInvoke`); a tool that takes a `tenantID` argument only ever receives the owner tenant.

### Never use `.optional()` / `.default()` / `.record()` / `z.unknown()` / `z.any()` / nested `z.object()` in a tool schema

OpenAI's strict function-calling mode requires **every** property of a tool's JSON Schema to be listed in `required`. `z.optional()` and `z.default()` both drop the field from `required`, silently breaking that contract. It also requires **`additionalProperties: false` on every single object** and a `type` key on every schema node — which rules out any dynamic/arbitrary-key object entirely. `z.record()`, `z.object({}).catchall(...)`, `z.unknown()`, and `z.any()` all produce a schema that violates one of these (a `propertyNames` keyword strict mode rejects outright, a non-`false` `additionalProperties`, or a typeless `{}` node). **There is no JSON-Schema-shape workaround for a "free-form key/value map" in strict mode — full stop.** ESLint enforces all of this as an **error** on `**/apps/api/src/@infra/http/mcp/tools/**/*.tool.ts`.

Instead:
- Optional semantics: `z.string().describe('... (Optional Field, send "" for empty)')` (required field, documented as optional)
- Default semantics: `z.enum([...]).describe('... (Default value: "note")')` (required field, documented default)
- Arbitrary key/value data, whether a "map" (CRM custom fields) or a "list of pairs" (order items): `z.string()` documented as a simple `"key: value"` list, **one pair per line, no JSON** — models are more reliable at producing this than correctly escaped/nested JSON inside a string. Parse it in the handler with `parseKeyValueLines()` (`src/utils/parseKeyValueLines.ts`) and throw a `ValidationError` subclass if it doesn't parse. See `OpportunityCreate.tool.ts` in `talqui-plugin-crms` (`customFields` + `InvalidCustomFieldsError`) and `OrderCreate.tool.ts` here (`items` as `"flavorID: scoops"` lines + `InvalidOrderItemsError`) for reference implementations.
- Nested objects in general: don't, not even a fixed-shape one inside an array (e.g. `z.array(z.object({...}))`). Only the top-level `z.object({...})` that defines the whole tool schema is allowed — no exceptions, even for schemas that would themselves be strict-mode-valid in isolation.

`ToolsRouter`'s `normalizeOpenAiSafeSchema()` (`@/server/normalizeOpenAiSafeSchema`) tolerates `.optional()`/`.default()`/`.record()` as a defensive safety net, auto-rewriting them at registration time. Note the `.record()` rewrite is only a **partial** mitigation — it clears the `propertyNames` rejection but still can't produce `additionalProperties: false`, so it doesn't make the schema fully compliant on its own. The router does **not** cover `z.unknown()`/`z.any()`/nested `z.object()` at all — these are lint-only with no runtime fallback. Tool authors should never rely on any of these safety nets; write schemas the safe way from the start.

## Talqui credential (`adapters/talquiAuthorization.ts`)

The only module that reads `AUTH_*` / `PLUGIN_TOKEN`. `getAccessToken()` is the cached `client_credentials` token (renewed 5 min early, single-flight); `withTalquiAuthorization(axios)` sets the header per request and retries once on 401; `hasPlatformCredential()` is `false` when unregistered and throws on a partial set. Errors thrown from here are new `Error`s or have the `Authorization` header removed. Any new outbound call to Talqui goes through `withTalquiAuthorization`.

## Plugin surface (`plugin/`)

- **Manifest**: `manifest.ts` is a hand-kept copy of the internal SDK's schema (version in the header; `sdkVersion` in the served manifest). `buildManifest` runs once at boot from `src/plugin.config.ts` + `capabilities/index.ts`; `plugin.urn` = `PLUGIN_URN` or `urn:talqui:<slug>:0`. `mcp` is declared in `plugin.config.ts` but emitted at the manifest root, and omitted when absent so the hash does not change. A change to identity, capabilities or `PUBLIC_URL` needs a restart and a "Sync" in Talqui.
- **Capabilities**: an `ICapability` (`id`, `version`, zod `inputs`, `outputs`, `writes`, `timeoutMs`, `execute`). The same object can be listed as a chatbot block and a workflow step. `execute` calls a use case and returns `{ output, variables? }`; variable values are strings.
- **Invoke guard**: one private `authenticate(authorization, callers, tenantIDs)` implements the rules; `authenticateInvoke(authorization, body)` (capabilities: Workflows + chatbot, body `tenantID` required) and `requireMcpInvoke` (Express middleware for `POST /mcp`: `urn:talqui:agents:0` + `urn:talqui:services-ai:0`, every `tools/call` `arguments.tenantID` must be the owner tenant) are the two entry points. Never fork the rules into a second file. MCP answers every refusal as a JSON-RPC 401 with `WWW-Authenticate: Bearer` and logs `McpAuthRejected` (token did not resolve) or `McpInvokeAuthorized`. Rules and their order are documented in the file header and mirror the SDK (0.4.0) and the MCP server package (0.7.0). Log names (`CapabilityCallerRejected`, `CapabilityAudienceRejected`, `CapabilityTenantRejected`) are part of that mirror. Legacy plugins (no tenant in the URN) cannot receive invokes. Active introspection answers are cached through `createIdentityCache` (`src/utils/identityCache.ts`: Map keyed by the SHA-256 of the token, 60 s capped by the token's `exp`, 1000 entries, oldest evicted). Cache the identity, never the verdict: rules 5 to 7 run on every request, and refusals or errors are never stored. Per-process, so a revoked token stays valid up to 60 s. Do not add bypasses or new callers without updating the header.
- **Router**: mounted through `HttpServer.init({ beforeHelmet })` because helmet's `Cross-Origin-Resource-Policy` and `X-Frame-Options` defaults would block the icon and the widget iframe. Errors go to the shared `catchError` middleware with `next(error)`.
- **Install hook** (`POST /.talqui/install-hooks/pre`): called by the registration before the plugin has credentials, so it cannot be authenticated. Validate the body, do nothing sensitive, answer a JSON object (merged into the connection settings).

## Operator auth (`http/express/middlewares/operator-auth.middleware.ts`)

`requireOperator` forwards the `Authorization` header (the operator's `p-token`, sent by the widget) to `${REST_API_ADDRESS}/whoami`, requires an operator identity of the plugin's tenant (owner tenant of `PLUGIN_URN`; any connected tenant for a legacy plugin; `superuser` passes) and sets `req.context.operator = { operatorID, operatorEmail }`. Operator identities are cached with the same `createIdentityCache` helper (60 s, keyed by the hash of the header); the tenant check runs on every request. Apply it to every `/v1` route the widget calls. Closed by default: an unregistered plugin answers 401. The only opt-out is `WIDGET_AUTH_DISABLED="true"`, checked at boot by `assertAuthOptOuts` (`src/utils/authOptOut.ts`, called from `src/index.ts`; it applies the same rules to `MCP_AUTH_DISABLED`): the boot fails in production or on a registered plugin, and a `WidgetAuthDisabled` / `McpAuthDisabled` warning is printed otherwise. Never add an implicit bypass.

## Plugin Controller

`@infra/plugin-controller/` keeps the SocketIO + REST connection to the Talqui platform. `index.ts` calls `Plugin.init()` only when `hasPlatformCredential()` is true. The socket `auth` option is a callback (a fresh token on every reconnect) and the axios instance is wrapped with `withTalquiAuthorization`. Log lines: `PluginConnected`, `PluginConnectionsSynced`, `RtmEventReceived`, `RtmConnectError`, `RtmAuthorizationFailed`, `PluginsAgentError`.

## Error Handling

Uses a hierarchical class-based system defined locally in `@application/errors/base.ts`:
- **AccessError** (401, 403)
- **ValidationError** (400, 404, 409, 422)
- **InfrastructureError** (500, 502, 503, 504)

All concrete errors are defined in `src/@application/errors/errors.ts`. Throw these directly from Controllers or Use Cases — the `catchError` middleware in `src/server/error-middleware.ts` serializes them.

## Type Separation Rule

Do not put `export type` in logic files. Always place them in a parallel `@types/` folder.

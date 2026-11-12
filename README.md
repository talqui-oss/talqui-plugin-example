<div align="center">

# Talqui Plugin Boilerplate

**A starter kit for building plugins that bridge your systems to the [Talqui](https://talqui.chat) AI-powered customer service platform.**

[![Node](https://img.shields.io/badge/node-%3E%3D24-339933?logo=node.js&logoColor=white)](.nvmrc)
[![TypeScript](https://img.shields.io/badge/typescript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MCP](https://img.shields.io/badge/Model_Context_Protocol-1.24-000000)](https://modelcontextprotocol.io)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](#license)

</div>

---

## Table of Contents

- [What is Talqui?](#what-is-talqui)
- [What is a Talqui Plugin?](#what-is-a-talqui-plugin)
- [Why this boilerplate?](#why-this-boilerplate)
- [What your plugin offers to Talqui](#what-your-plugin-offers-to-talqui)
- [Quick start](#quick-start)
- [Register your plugin](#register-your-plugin)
  - [Hosting requirements](#hosting-requirements)
  - [Testing from your machine with a tunnel](#testing-from-your-machine-with-a-tunnel)
  - [When the registration fails](#when-the-registration-fails)
  - [Managing the plugin and its secret](#managing-the-plugin-and-its-secret)
- [Inspecting your MCP tools](#inspecting-your-mcp-tools)
- [Project layout](#project-layout)
- [Legacy plugins](#legacy-plugins)
- [Documentation](#documentation)
- [License](#license)

---

## What is Talqui?

[Talqui](https://talqui.chat) is an **omni-channel customer service platform** that unifies conversations across channels (WhatsApp, Instagram, Telegram, marketplace inboxes, custom channels, etc.) and provides a **virtual AI agent** that handles attendance by following the procedures you define.

You do **not** need to host or rewrite any part of Talqui to extend it — Talqui ships with a plugin architecture so that companies and individual developers can plug their own systems into the platform without touching the Talqui core.

## What is a Talqui Plugin?

A **plugin** is a self-contained service that lives **in your infrastructure** and exposes a contract Talqui understands. From Talqui's perspective, a plugin is a remote address Talqui can call to retrieve information, perform actions, or hand control over to during a conversation.

A plugin is the bridge between **your domain** (databases, ERPs, CRMs, ticketing systems, marketplaces, billing, e-commerce — anything you already run internally) and **the Talqui platform**. When a customer asks the virtual agent "what's the status of my order?", Talqui hands the request to your plugin — your plugin replies — Talqui delivers the answer back to the customer. You stay in control of the data and the integration logic; Talqui handles the conversation, the channels, and the agent.

## Why this boilerplate?

You are not required to use this boilerplate. You can implement a Talqui-compatible plugin in any language or framework — what matters is exposing the right HTTP/MCP contracts to Talqui.

**This repository exists to save you that work.** It is an opinionated, production-shaped starting point that already wires up everything Talqui expects: an Express HTTP server, the discovery manifest Talqui reads to register your plugin, OAuth client authentication towards the platform, guarded capability routes (workflow steps and chatbot blocks), the real-time event connection, an MCP (Model Context Protocol) server, a clean-architecture skeleton you can extend, and a working demo (the in-memory "Ice Cream Shop") that proves end-to-end behavior without any external dependency.

You clone it, replace the demo domain with your own business logic, deploy it, and register it yourself in Talqui by pasting one URL.

## What your plugin offers to Talqui

Once registered, the plugin is installed on **your own tenant** and offers:

| What | Where it shows up in Talqui | Code |
|---|---|---|
| **Workflow steps** | The Workflows builder, as a step with your inputs and output branches | `apps/api/src/@infra/plugin/capabilities/` |
| **Chatbot blocks** | The chatbot flow builder, as a block | same files |
| **Sidebar widget** | An iframe next to every conversation, for your operators | `apps/widget/` |
| **Real-time events** | Your API receives the tenant's events over a socket | `apps/api/src/@infra/plugin-controller/` |
| **MCP tools** | The Talqui AI agent, copilot and public MCP gateway can call them | `apps/api/src/@infra/http/mcp/tools/` |
| **Calls to the Talqui API** | Your API calls the platform as the plugin (OAuth client) | `apps/api/src/@infra/adapters/talquiAuthorization.ts` |

The demo ships one capability, **"Check ice cream stock"**, as both a workflow step and a chatbot block.

### MCP tools for the Talqui AI

The example also serves an MCP server (`POST /mcp`, three demo tools) and declares it in the manifest (`mcp: { path: '/mcp' }` in `plugin.config.ts`). The flow:

1. **Declare it.** `mcp.path` is a path on the **same origin** as the manifest URL (a single leading `/`); another host is refused.
2. **Register, or press "Sync"** on a plugin that is already registered. Talqui stores `<your address>/mcp` as the plugin's MCP address and shows it on the plugin's row.
3. **Talqui calls it.** The AI agent and copilot, and Talqui's public MCP gateway, list and call your tools. Each request carries a short-lived token issued for your plugin and your tenant; the API accepts nothing else on `POST /mcp` (see the [API guide](apps/api/README.md#talqui-plugin-routes)).

> **The feature is behind a platform flag** that Talqui turns on per environment. Until it is on for yours, the registration still validates `mcp.path` but your tools do not appear to the AI. If they are missing after a "Sync", that is the first thing to check with Talqui.

Tool names, descriptions and results are read by the AI: write them carefully, and keep the list short. Removing `mcp` from `plugin.config.ts` (restart, then "Sync") turns your MCP off in Talqui.

## Quick start

```bash
# 1. Clone and install
git clone https://github.com/talqui-oss/talqui-plugin-example.git
cd talqui-plugin-example
pnpm install

# 2. Create your local env from the example
cp apps/api/.env.example apps/api/.env

# 3. Run the dev server
pnpm dev
```

The API starts on `http://localhost:9050` with **no credentials**: that is the normal state before registration. It logs `PluginNotRegistered` once, serves the discovery manifest, and opens no connection to Talqui.

```bash
curl http://localhost:9050/                                 # heartbeat
curl http://localhost:9050/.well-known/talqui-plugin        # the manifest Talqui will read
pnpm manifest:check                                         # validates it (API must be running)
```

The demo routes under `/v1` (the ones the widget calls) require a Talqui operator and answer **401 until the plugin is registered**. To try them on your machine, with `curl` or the standalone widget, uncomment `WIDGET_AUTH_DISABLED="true"` in `apps/api/.env` and restart. **Local development only:** it opens those routes to anyone, and the API refuses to boot with it in production or once the plugin is registered (remove the line before you paste the registration block). `MCP_AUTH_DISABLED="true"` does the same for `POST /mcp`.

```bash
curl -X POST http://localhost:9050/v1/flavors/search \
     -H 'content-type: application/json' \
     -d '{"field":"name","value":"choc"}'
```

Requires **Node.js ≥ 24** and **pnpm ≥ 10**.

## Register your plugin

Registration is self-service and takes a few minutes. You need to be an **owner or manager** of the tenant.

1. **Make it yours.** Edit [`apps/api/src/plugin.config.ts`](apps/api/src/plugin.config.ts) (slug, name, summary, description) and replace `apps/api/public/icon.svg`. The **slug can never change** after registration.
2. **Publish the API** on a public https address (see [Hosting requirements](#hosting-requirements); for a first test, a [tunnel](#testing-from-your-machine-with-a-tunnel) is enough). Set `PUBLIC_URL` to that address in `apps/api/.env` so the widget is declared. Leave the credentials empty.
3. **Open the manifest URL** in a browser: `https://<your-address>/.well-known/talqui-plugin`. You must see JSON. `pnpm manifest:check https://<your-address>` validates it.
4. **In Talqui**, open Settings (Configurações), go to the custom plugins screen and press **"Criar plugin"**. Paste the manifest URL from step 3.
5. **Copy the block Talqui shows.** It is shown **once**:

   ```dotenv
   PLUGIN_ID="..."
   PLUGIN_URN="urn:talqui:<your-slug>:0:<your-tenant-id>"
   AUTH_URL="..."
   AUTH_CLIENT_ID="..."
   AUTH_CLIENT_SECRET="..."
   ```

6. **Paste it** over the five empty lines of the registration block in `apps/api/.env` (and remove `WIDGET_AUTH_DISABLED` / `MCP_AUTH_DISABLED` if you set them) and **restart** the API. All five or none: a partial paste stops the boot with a message naming what is missing.
7. **Check the logs.** A healthy start prints, in order:

   ```
   [talqui] TokenIssued { expiresInSeconds: 3600 }
   [plugin] PluginConnected
   [plugin] PluginConnectionsSynced { tenantIDs: [ '<your-tenant-id>' ] }
   ```

   and then one `[plugin] RtmEventReceived` line per event of your tenant (send a message in any conversation to see one).
8. **Press "Sync"** on the plugin in Talqui. The manifest now carries the `PLUGIN_URN` Talqui assigned; until the plugin serves it, the sync warns `manifest_urn_mismatch` and Workflows ignores your steps.
9. **Use it.** Add the "Check ice cream stock" step to a workflow or the block to a chatbot flow and run it. The API logs `CapabilityCaller` (who called, for which plugin and tenant) and `CapabilityCompleted`. When the AI uses an MCP tool it logs `McpInvokeAuthorized`. Open a conversation: the widget shows the catalog and, at the top, the operator the API resolved.

Never commit `.env`, and never paste the secret anywhere else: whoever holds it can act as your plugin on your tenant.

### Hosting requirements

Talqui reads the manifest from its own servers, so the address must be:

- **`https`**, on the **default port 443** (no `:9050` in the URL; put a reverse proxy or your host's TLS in front);
- a **DNS name**, not an IP address;
- **publicly resolvable and reachable** (no private network, no `localhost`).

The widget iframe and the icon are loaded by the operator's browser from the same address, so the certificate must be valid for browsers too.

With Docker (build from the repository root):

```bash
docker build -f apps/api/Dockerfile -t my-talqui-plugin .
docker run -p 9050:9050 --env-file apps/api/.env my-talqui-plugin
```

### Testing from your machine with a tunnel

```bash
pnpm build                                  # API + widget
pnpm --filter plugin/api start              # serves the API and the widget on :9050

# in another terminal, one of:
ngrok http 9050
cloudflared tunnel --url http://localhost:9050
```

Put the https address the tunnel prints in `PUBLIC_URL`, restart, and register with `<that address>/.well-known/talqui-plugin`.

- **Free tunnel addresses change on every start.** After a change: update `PUBLIC_URL`, restart, then in Talqui use "Sync" with the new manifest URL. Your credentials stay the same.
- **ngrok's free plan shows a warning page to browsers** before the first visit. Talqui's server-side fetch of the manifest is not affected, but the **widget iframe and the plugin icon are** (they are loaded by a browser and show ngrok's page or a broken image). Use a paid/reserved ngrok domain or `cloudflared` when you test the widget.

### When the registration fails

Talqui answers with a reason:

| Reason | Meaning | Fix |
|---|---|---|
| `not_https` | The URL is not `https://` | Serve it over TLS |
| `invalid_url` | Not a valid URL, an IP address, or a port other than 443 | Use `https://<dns-name>/.well-known/talqui-plugin` |
| `blocked_address` | The name resolves to a private or internal address | Use a public address |
| `unresolvable` | DNS lookup failed | Check the domain |
| `timeout` / `network_error` | Talqui could not connect or got no answer in time | Check that the API is up and reachable from the internet |
| `bad_status` | The URL did not answer 200 | Open it in a browser; check the path and your proxy |
| `invalid_json` / `too_large` | The answer is not the manifest | Something else is answering on that URL |
| manifest invalid (with a list of fields) | A field of the manifest breaks a rule | Run `pnpm manifest:check`; fix `plugin.config.ts` |
| name reserved | The slug belongs to another plugin or was used before | Choose another `slug` |
| already registered | This manifest URL is already a plugin of your tenant | Use "Sync" on the existing one |

A tenant can hold at most **10** custom plugins.

### Managing the plugin and its secret

All from the same screen in Talqui:

- **The secret is shown once.** Lost it? **Rotate** it: you get a new block, the old secret stops working. Paste and restart.
- **Disable** blocks the plugin's credentials and its connection (tokens already issued live up to 1 hour). **Enable** brings it back.
- **Delete** is only possible after disabling. The slug is not reusable afterwards.
- **Sync** re-reads the manifest. Do it after every change to `plugin.config.ts` (including `mcp`), to a capability, or to `PUBLIC_URL`.
- **Moved to another address?** Sync with the new manifest URL. The plugin keeps its ID, URN and credentials, and its MCP address follows the new origin.

## Inspecting your MCP tools

You can validate the demo MCP tools locally with the official **MCP Inspector**. The inspector is a visual debugger that connects to your running MCP server, lists every tool you exposed, and lets you call them with arbitrary inputs to verify the response.

Open **two terminals**:

```bash
# Terminal 1 — run the API
pnpm dev

# Terminal 2 — launch the inspector
pnpm mcp:inspect
```

`pnpm mcp:inspect` is wired into Turborepo and forwards to `apps/api/package.json`. It opens the inspector in your browser pre-configured to connect to `http://localhost:9050/mcp` (see [`apps/api/mcp.json`](apps/api/mcp.json)).

`POST /mcp` only answers Talqui and is **closed (401) until the plugin is registered**. For the inspector (or `curl`) on your machine, uncomment `MCP_AUTH_DISABLED="true"` in `apps/api/.env` and restart. **Local development only:** it opens the endpoint to anyone, and the API refuses to boot with it in production or once the plugin is registered. How the tools reach the Talqui AI: [MCP tools for the Talqui AI](#mcp-tools-for-the-talqui-ai).

## Project layout

```
talqui-plugin-boilerplate/
├── apps/
│   ├── api/                # ← The plugin backend (Express + MCP server)
│   │   ├── src/
│   │   │   ├── @application/      # Domain layer (entities, use cases, services)
│   │   │   ├── @infra/            # Infrastructure (routes, controllers, MCP tools)
│   │   │   │   ├── adapters/talquiAuthorization.ts   # OAuth client token for Talqui
│   │   │   │   └── plugin/        # Manifest, capabilities, invoke guard
│   │   │   ├── plugin.config.ts   # Your plugin's identity (slug, name, icon, widget)
│   │   │   ├── server/            # Inline HTTP + MCP server framework
│   │   │   └── index.ts           # Entry point
│   │   ├── mcp.json               # MCP Inspector configuration
│   │   └── README.md              # Full API guide — start here when coding
│   └── widget/             # ← Sidebar UI (Vue 3 + Vite, embedded as an iframe)
│       ├── src/
│       │   ├── utils/             # Host event dialogue (pluginBridge.ts) + helpers
│       │   ├── components/ui/     # shadcn-vue primitives (Tailwind + Lucide)
│       │   ├── views/             # Routed screens
│       │   └── main.ts            # Entry point (mounts, then opens the host channel)
│       └── README.md              # Full widget guide
├── packages/                       # Shared monorepo packages (lint config)
├── turbo.json                      # Monorepo task pipelines
└── pnpm-workspace.yaml
```

> Backend work happens inside [`apps/api/`](apps/api/) — see [`apps/api/README.md`](apps/api/README.md) for adding tools/routes and replacing the demo domain. The optional operator UI lives in [`apps/widget/`](apps/widget/) — see [`apps/widget/README.md`](apps/widget/README.md).

## Legacy plugins

Plugins created before the self-service registration received a `PLUGIN_ID` / `PLUGIN_TOKEN` pair from Talqui. The code still sends that credential when `PLUGIN_TOKEN` is set, so those deployments keep working. It is not available to new plugins: register as described above.

## Documentation

- 📘 **[`apps/api/README.md`](apps/api/README.md)** — full developer guide for the API
- 🖼️ **[`apps/widget/README.md`](apps/widget/README.md)** — the sidebar widget UI (Vue 3 + shadcn-vue)
- 📐 **[`AGENTS.md`](AGENTS.md)** — high-level architectural map (also referenced by AI coding assistants)
- 🌐 **[docs.talqui.chat](https://docs.talqui.chat)** — Talqui platform documentation
- 📨 **[Session Start](https://docs.talqui.chat/guides/sessions/)** — opening conversations from your plugin
- 🤖 **[Chatbot / Procedure builder](https://docs.talqui.chat/guides/bot-builder/)** — where your chatbot blocks appear
- 📬 **[REST API Postman collection](https://documenter.getpostman.com/view/31241842/2s9YXpWeTg)**
- ⚡ **[RTM API](https://docs.talqui.chat/references/rtm-api/v1/)** — the Real-Time Messages channel your plugin can join

## License

[ISC](LICENSE) — free for commercial use. Build something cool.

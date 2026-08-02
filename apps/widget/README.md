# Talqui Plugin Boilerplate — Widget

The Widget is a **Vue 3 + TypeScript + Vite** single-page app that Talqui embeds as a **sidebar iframe** next to a conversation. When an operator (or the virtual agent) is handling a chat, this widget shows context or lets them act on your plugin — list data, trigger actions, display records from your external systems.

It is fully **self-contained**: no private Talqui packages, no private registry. Everything installs from the public npm registry.

## Stack

| Concern | Choice |
|---|---|
| Framework | Vue 3 (Options API in app code) |
| Build | Vite 6 |
| State | Pinia |
| Routing | Vue Router |
| UI components | [shadcn-vue](https://www.shadcn-vue.com/) (Reka UI) — vendored under `src/components/ui` |
| Styling | Tailwind CSS v4 (design tokens in `src/assets/index.css`) |
| Icons | [Lucide](https://lucide.dev/) (`lucide-vue-next`) |
| Host channel | `src/utils/pluginBridge.ts` (plain `window.postMessage`, no lib) |
| HTTP | plain `axios`, called directly in Pinia stores (no client abstraction) |

## How it boots (important)

The widget is embedded as an iframe and talks to the host (Talqui Web App) over the browser's `postMessage` channel — a short **event dialogue**:

1. host → `widget:init` (this widget's id)
2. widget → `widget:height` (size my iframe) and `widget:acquire-session` (**"which conversation is open?"**)
3. host → `widget:session` (the answer — session data used for API calls)

Talqui re-renders the widget from scratch on every conversation click, so this dialogue runs on each load. The app mounts immediately (`src/main.ts`) and opens the channel from `App.vue`'s `mounted()` hook. See `src/utils/pluginBridge.ts` for the full explanation.

For **standalone development**, `src/dev/mockParent.ts` plays the host side of the dialogue (DEV-only, stripped from production builds) so `pnpm dev` initializes in your browser.

## Development

```bash
# From the repo root — install the whole workspace
pnpm install

# Start only the widget (Vite dev server on http://localhost:9060)
pnpm --filter plugin/widget dev
```

Point the widget at your Plugin API with the env var (already defaulted):

```bash
# apps/widget/.env.development
VITE_PLUGIN_API_ADDRESS=http://localhost:9050/v1
```

Run the API too (`pnpm --filter <api> dev` in `apps/api`, port 9050) so the widget has data to load.

## What the demo does (consumes the Plugin API end-to-end)

- **Sabores** tab — flavor catalog from `POST /flavors/search`, enriched with stock from `POST /stock/list` (`src/store/flavors.ts`, `src/store/stock.ts`).
- **Estoque** tab — stock batches from `POST /stock/list`.
- **Order popup** — the "Pedir" button asks the host to open a modal iframe (`modal:show`) at `/popup/order/:flavorID`. That popup reads the flavor with `POST /flavors/read` and places the order with `POST /orders/create`, then closes itself. See `src/utils/popupBridge.ts` and `src/views/PopupOrderView.vue`.

> **Testing the popup in standalone dev:** `modal:show` only does something inside the real Talqui host. To preview the popup form locally, open its route directly, e.g. `http://localhost:9060/popup/order/flavor-vanilla`.

## Build

```bash
pnpm --filter plugin/widget build      # vue-tsc typecheck + vite build → dist/
pnpm --filter plugin/widget preview    # preview the production build
```

## Adding UI components

This project uses shadcn-vue. Add more primitives with its CLI (they land in `src/components/ui`):

```bash
pnpm dlx shadcn-vue@latest add card input badge
```

The `Button` and `Spinner` primitives are already vendored as examples. Retheme the whole widget by editing the CSS variables in `src/assets/index.css` — nothing else needs to change.

## Documentation

If you are editing this app, read [`AGENTS.md`](./AGENTS.md) for the architecture, the host bridge protocol, and layer-by-layer guidance.

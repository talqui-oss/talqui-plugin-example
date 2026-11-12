# AGENTS.md — Widget Application

The operator **sidebar widget** rendered inside the Talqui conversation UI. A **Vue 3 + Vite** SPA. This file is for AI coding assistants and contributors editing the source — the end-user guide is [`README.md`](README.md).

> Detailed guides are split into nested `AGENTS.md` files by layer. Read only the one your task touches:
> - **State + making requests (Pinia stores, plain axios)** → [`src/store/AGENTS.md`](src/store/AGENTS.md)
> - **Host dialogue (iframe ↔ parent events)** → `src/utils/pluginBridge.ts` (documented inline)

---

## 🏗️ Context: the widget's role

The widget runs inside an `<iframe>` in the Talqui conversation screen and talks to the
parent (the Talqui Web App) only over the browser's `postMessage` channel — a small
**event dialogue**, not shared code. See `src/utils/pluginBridge.ts` for the full write-up.

```mermaid
sequenceDiagram
    participant P as Talqui Web App (parent)
    participant W as Widget (iframe)
    P->>W: widget:init  (your widgetID)
    W->>P: widget:height  (size my iframe)
    W->>P: widget:acquire-session  ← "which conversation is open?"
    P->>W: widget:session  ← the answer (session data)
    Note over W: store session → call the Plugin API with the p-token
```

**Every conversation click re-renders the widget from scratch.** It has no memory of the
previous chat, so on each render it re-runs the dialogue above to (re)discover the current
session. The channel is opened from `App.vue`'s `mounted()` hook (`listenToParent(...)`),
and closed in `beforeUnmount()`.

The operator's token is **not** part of the dialogue: the host opens the iframe as `<widget url>?tenantID=&sessionID=&widgetID=&p-token=<token>`. `src/store/settings.ts` reads `p-token` at module load and every API call sends it as `Authorization: Bearer`. The Plugin API validates it with Talqui and refuses calls without a valid one.

The app is built with `base: '/widget/'` (`vite.config.ts`) and served by the Plugin API under that path, so in production the API is same-origin (`VITE_PLUGIN_API_ADDRESS=/v1`). Use `import.meta.env.BASE_URL` for anything that builds a URL to this app (router history, popup URLs).

For standalone dev, `src/dev/mockParent.ts` plays the parent side of the dialogue (DEV-only); the dev server is at `http://localhost:9060/widget/`, and the local API needs `WIDGET_AUTH_DISABLED="true"` (dev only) because the mock has no real operator token.

---

## 📂 Folder structure

```
src/
├── assets/index.css     # Tailwind v4 + shadcn design tokens (retheme here)
├── components/
│   ├── ui/              # shadcn-vue primitives (Button, Spinner) — vendored
│   └── FlavorListItem.vue
├── dev/mockParent.ts    # DEV-only parent-dialogue simulator
├── lib/utils.ts         # cn() Tailwind class merge (shadcn)
├── router/              # Vue Router (/flavors, /stock, /popup/order/:flavorID)
├── store/               # -> READ src/store/AGENTS.md
│   ├── settings.ts      # host context (widgetID, session, p-token, resolved operator)
│   ├── flavors.ts       # flavors catalog (POST /flavors/search)
│   └── stock.ts         # stock levels (POST /stock/list)
├── types/iceCream.ts    # API domain types (IFlavor, IStockItem, IOrder)
├── utils/
│   ├── formatters.ts    # pure formatting helpers
│   ├── pluginBridge.ts  # sidebar ⇄ host event dialogue (plain window.postMessage)
│   └── popupBridge.ts   # open/close/size POPUPS via modal:show
├── views/
│   ├── FlavorsView.vue    # catalog + stock, with an "order" button (sidebar tab)
│   ├── StockView.vue      # stock batches (sidebar tab)
│   └── PopupOrderView.vue # order form shown as a popup (/popup/order/:flavorID)
├── App.vue              # sidebar shell (opens the channel) OR bare popup frame
└── main.ts              # entry: Pinia, Router, mount
```

---

## 🚨 Essential patterns

### 1. Options API in app code
App components/views use the **Options API** (`data`, `computed`, `methods`). The only `<script setup>` files are the vendored shadcn primitives under `components/ui` — leave those as shadcn ships them.

### 2. UI = shadcn-vue + Tailwind + Lucide
- Use vendored primitives from `@/components/ui/*` (e.g. `Button`, `Spinner`).
- Style with Tailwind utility classes; use the **semantic tokens** (`bg-background`, `text-muted-foreground`, `border-border`, `text-primary`, …) so light/dark theming works. Colors live in `src/assets/index.css`.
- Icons are Lucide components imported from `lucide-vue-next` (`import { Search } from 'lucide-vue-next'`). Pass icon components as props via `markRaw(...)`.
- Add more primitives with `pnpm dlx shadcn-vue@latest add <name>`.

### 3. No private dependencies
This app is a public quickstart. Do **not** reintroduce `@talqui-chat/*` packages, private registries, or `github:` deps. The host dialogue lives in `src/utils/pluginBridge.ts` (plain functions) — edit it freely.

### 4. Data flow — plain axios, no HTTP client
There is no HTTP abstraction. Call `axios` directly inside a Pinia store action (or, for an isolated popup, a component method) — read the token from the settings store (`settings.token`, the `p-token` of the iframe URL) and use `VITE_PLUGIN_API_ADDRESS` as the base URL. The stores `flavors.ts` / `stock.ts` are working examples; `PopupOrderView.vue` shows the in-component variant. See [`src/store/AGENTS.md`](src/store/AGENTS.md).

### 5. Popups (`modal:show`)
A view can ask the host to open a **second, modal iframe** over the conversation — used here for the order form. The flavors list calls `openPopup(...)` (`src/utils/popupBridge.ts`), which sends `modal:show` with a URL pointing at this app's `/popup/order/:flavorID` route. The popup is a bare frame (no sidebar shell, no dialogue) that reads its context from URL query params, calls the API, and closes itself with `closePopup(...)`. `App.vue` renders popup routes without the shell.

> The demo consumes the Plugin API end-to-end: `flavors/search` + `stock/list` (sidebar) and `flavors/read` + `orders/create` (popup). Replace the ice-cream domain with your own.

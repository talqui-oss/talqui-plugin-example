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
    Note over W: store session → call the Plugin API scoped to it
```

**Every conversation click re-renders the widget from scratch.** It has no memory of the
previous chat, so on each render it re-runs the dialogue above to (re)discover the current
session. The channel is opened from `App.vue`'s `mounted()` hook (`listenToParent(...)`),
and closed in `beforeUnmount()`.

For standalone dev, `src/dev/mockParent.ts` plays the parent side of the dialogue (DEV-only).

---

## 📂 Folder structure

```
src/
├── assets/index.css     # Tailwind v4 + shadcn design tokens (retheme here)
├── components/
│   ├── ui/              # shadcn-vue primitives (Button, Spinner) — vendored
│   ├── FlavorListItem.vue
│   └── LocationCard.vue
├── dev/mockParent.ts    # DEV-only parent-dialogue simulator
├── lib/utils.ts         # cn() Tailwind class merge (shadcn)
├── router/              # Vue Router (home → addresses, /flavors, /addresses)
├── store/               # -> READ src/store/AGENTS.md  (settings.ts = host context)
├── utils/
│   ├── formatters.ts    # pure formatting helpers
│   └── pluginBridge.ts  # widget ⇄ host event dialogue (plain window.postMessage)
├── views/               # routed pages (lazy-loaded)
├── App.vue              # shell: opens the host channel on mount + bottom nav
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
There is no HTTP abstraction. To fetch from the Plugin API, call `axios` directly inside a Pinia store action (or, for a one-off, a component method) — read the token from the settings store and use `VITE_PLUGIN_API_ADDRESS` as the base URL. See [`src/store/AGENTS.md`](src/store/AGENTS.md) for the exact pattern. The demo screens (Flavors, Addresses) use static data as placeholders you replace.

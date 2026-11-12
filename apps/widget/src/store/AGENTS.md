# AGENTS.md — Stores (Pinia)

State management for the widget. One store is central: **`settings.ts`**, which holds the context the host hands over through the event dialogue (see `src/utils/pluginBridge.ts`).

## `settings.ts` — host context

Filled by `App.vue` as the dialogue plays out: `widget:init` sets `widgetID`, and the `widget:session` reply sets `session`.

| State | Meaning |
|---|---|
| `isLoading` | `true` until `widget:init` arrives; drives the app-level spinner in `App.vue` |
| `widgetID` | Unique widget instance id, sent with messages back to the host |
| `session` | The current conversation session (the answer to `widget:acquire-session`) |
| `token` | The operator's `p-token`, read from the iframe URL query string |
| `operatorEmail` | The operator the Plugin API resolved from the token (`GET /me`) |

Getters: `getLoading`, `getWidgetID`, `getSession`. Actions: `setWidgetID`, `setSession`, `setLoading`.

The operator's token does **not** come through the dialogue: the host opens the iframe as `<widget url>?tenantID=&sessionID=&widgetID=&p-token=<token>`. `settings.ts` reads `p-token` once at module load (state `token`) and every request sends it as `Authorization: Bearer <token>`. The Plugin API validates it against Talqui (`/whoami`) and refuses requests without a valid one; `fetchOperator()` calls `GET /me` and stores the resolved `operatorEmail`, shown at the top of the sidebar.

## Making requests — plain axios in the store

There is **no HTTP client abstraction** in this boilerplate. Call your Plugin API with `axios` directly inside a store action — it's the simplest thing to read and change. `VITE_PLUGIN_API_ADDRESS` is the base URL (see `.env.development`); the token comes from `settings.token`.

Working examples ship in this folder: **`flavors.ts`** (`POST /flavors/search`) and **`stock.ts`** (`POST /stock/list`). The pattern:

- **State** is plain data (`items`, `loading`, `error`).
- **Actions** call `axios` and mutate state (grab the token from the settings store).
- **Views** read state and dispatch actions — they don't fetch directly.

```ts
import axios from 'axios';
import { defineStore } from 'pinia';
import { useSettingsStore } from './settings';
import type { IFlavor } from '@/types/iceCream';

const API_ADDRESS = import.meta.env.VITE_PLUGIN_API_ADDRESS;

export const useFlavorsStore = defineStore('flavors', {
  state: () => ({ flavors: [] as IFlavor[], loading: false, error: '' }),
  actions: {
    async fetch() {
      const settings = useSettingsStore();
      this.loading = true;
      this.error = '';
      try {
        const { data } = await axios.post<{ flavors: IFlavor[] }>(
          `${API_ADDRESS}/flavors/search`,
          { field: 'name', value: '' },
          { headers: { Authorization: `Bearer ${settings.token}` } }
        );
        this.flavors = data.flavors;
      } catch (err) {
        this.error = 'Não foi possível carregar os sabores.';
        console.error(err);
      } finally {
        this.loading = false;
      }
    },
  },
});
```

> Prefer stores for shared data. For a request tied to a single, isolated screen — like `PopupOrderView.vue`, which has no access to the sidebar's Pinia state — calling `axios` straight from the component method is fine too.

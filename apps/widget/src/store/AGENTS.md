# AGENTS.md — Stores (Pinia)

State management for the widget. One store is central: **`settings.ts`**, which holds the context the host hands over through the event dialogue (see `src/utils/pluginBridge.ts`).

## `settings.ts` — host context

Filled by `App.vue` as the dialogue plays out: `widget:init` sets `widgetID`, and the `widget:session` reply sets `session`.

| State | Meaning |
|---|---|
| `isLoading` | `true` until `widget:init` arrives; drives the app-level spinner in `App.vue` |
| `widgetID` | Unique widget instance id, sent with messages back to the host |
| `session` | The current conversation session (the answer to `widget:acquire-session`) |

Getters: `getLoading`, `getWidgetID`, `getSession`. Actions: `setWidgetID`, `setSession`, `setLoading`.

The host includes the auth context in the session payload, so read the token from `session.token` when you make a request (adjust the field to match what your host sends).

## Making requests — plain axios in the store

There is **no HTTP client abstraction** in this boilerplate. Call your Plugin API with `axios` directly inside a store action — it's the simplest thing to read and change. `VITE_PLUGIN_API_ADDRESS` is the base URL (see `.env.development`).

Create `src/store/<domain>.ts`:

- **State** is plain data.
- **Actions** call `axios` and mutate state (grab the token from the settings store).
- **Views/components** dispatch actions and read state — they don't fetch directly.

```ts
import axios from 'axios';
import { defineStore } from 'pinia';
import { useSettingsStore } from './settings';

export const useFlavorsStore = defineStore('flavors', {
  state: () => ({ items: [] as unknown[], loading: false }),
  actions: {
    async fetch() {
      const settings = useSettingsStore();
      this.loading = true;
      try {
        const { data } = await axios.get(`${import.meta.env.VITE_PLUGIN_API_ADDRESS}/flavors`, {
          headers: { Authorization: `Bearer ${settings.session?.token ?? ''}` },
        });
        this.items = data;
      } finally {
        this.loading = false;
      }
    },
  },
});
```

> Prefer stores for shared/persisted data. For a one-off request tied to a single screen, calling `axios` straight from that component's method is fine too — keep it wherever it's easiest to follow.

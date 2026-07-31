/**
 * DEV-ONLY parent simulator.
 *
 * In production the widget is embedded as an iframe inside the Talqui Web App, which
 * drives the dialogue described in src/utils/pluginBridge.ts. Running `pnpm dev` and
 * opening the app directly in a browser has no host, so nothing would initialize.
 *
 * This helper plays the part of the parent so you can develop the widget standalone.
 * It is imported only when `import.meta.env.DEV` is true (see main.ts) and is excluded
 * from production bundles.
 *
 * It reproduces the full round trip:
 *   1. sends `widget:init` to kick things off;
 *   2. listens for the widget's `widget:acquire-session` question and answers it
 *      with `widget:session`.
 *
 * Tweak the payloads below to exercise different contexts locally.
 */
function post(message: Record<string, unknown>): void {
  window.postMessage(JSON.stringify(message), '*');
}

export function mockParentHandshake(): void {
  // Answer the widget's "which session is open?" question.
  window.addEventListener('message', (event) => {
    if (typeof event.data !== 'string') return;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(event.data);
    } catch {
      return;
    }
    if (parsed['name'] === 'widget:acquire-session') {
      post({
        name: 'widget:session',
        data: {
          sessionID: 'dev-session-id',
          tenantID: 'dev-tenant-id',
          token: 'dev-token',
          contactName: 'Dev Contact',
        },
      });
    }
  });

  // Kick off the dialogue: tell the widget who it is (next tick, so App.vue is listening).
  setTimeout(() => {
    post({
      name: 'widget:init',
      widgetID: 'dev-widget-id',
      data: { sessionID: 'dev-session-id' },
    });
  }, 0);
}

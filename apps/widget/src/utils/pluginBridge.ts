/**
 * pluginBridge — how this widget talks to the Talqui Web App.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * THE BIG PICTURE
 *
 * This widget runs inside an <iframe> embedded in the Talqui conversation screen.
 * The iframe and its parent page (the main Talqui Web App) cannot call each other's
 * code directly — for security, browsers isolate them. The only way across the
 * boundary is the `postMessage` channel:
 *
 *   • the parent posts messages DOWN into the iframe   → we read them with
 *     `window.addEventListener('message', ...)`
 *   • the widget posts messages UP to the parent        → we send them with
 *     `window.top.postMessage(...)`
 *
 * So think of the widget as opening a small "event channel" with the main app and
 * holding a short DIALOGUE over it.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * THE DIALOGUE (runs every time the widget renders)
 *
 * Talqui re-renders this widget from scratch every time the operator clicks a
 * different conversation — the widget has no memory of the previous chat. On each
 * render it asks the main app what it needs to know:
 *
 *   1. Parent → widget   'widget:init'             "you are instance <widgetID>"
 *   2. widget → Parent   'widget:height'           "please size my iframe to N px"
 *   3. widget → Parent   'widget:acquire-session'  "which conversation is open now?"  ← the question
 *   4. Parent → widget   'widget:session'          "here is the current session"      ← the answer
 *
 * Steps 3 and 4 are the heart of it: the widget ASKS which session (conversation)
 * is currently open, and the parent ANSWERS with that session's data. From then on
 * the widget knows which conversation it is attached to and can call your Plugin API
 * scoped to it.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * WIRE FORMAT
 *
 * Every message is a JSON string shaped like `{ name, data, widgetID? }`.
 * Anything that is not a JSON string (the browser delivers many unrelated `message`
 * events) is ignored.
 *
 * This file is intentionally a plain set of functions — no Vue plugin, no class.
 * It is initialized from `App.vue` right after the app renders. Extend it by adding
 * more `emit*` helpers or more event names below.
 * ────────────────────────────────────────────────────────────────────────────
 */

/** Events the parent (Talqui Web App) sends DOWN to the widget. */
export type WidgetEventName = 'widget:init' | 'widget:session' | 'widget:connections';

/** A decoded message received from the parent. */
export interface ParentMessage {
  name: WidgetEventName | string;
  data: Record<string, unknown>;
  widgetID?: string;
}

/** Map of `event name → handler` you pass to {@link listenToParent}. */
export type ParentMessageHandlers = Partial<Record<WidgetEventName, (message: ParentMessage) => void>>;

/**
 * Turn a raw `message` event payload into a {@link ParentMessage}, or `null` if it
 * is not one of our JSON messages. Accepts both `{ name, data }` and the legacy
 * `{ eventName, eventData }` shape.
 */
function decode(raw: unknown): ParentMessage | null {
  if (typeof raw !== 'string') return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const name = (parsed['name'] ?? parsed['eventName']) as string | undefined;
  if (!name) return null;

  return {
    name,
    data: (parsed['data'] ?? parsed['eventData'] ?? {}) as Record<string, unknown>,
    widgetID: parsed['widgetID'] as string | undefined,
  };
}

/**
 * Start listening for messages from the parent and route each one to the matching
 * handler. Returns an `unsubscribe` function — call it when the widget unmounts.
 *
 * ```ts
 * const stop = listenToParent({
 *   'widget:init': ({ widgetID }) => { ... },
 *   'widget:session': ({ data }) => { ... },
 * });
 * // later: stop();
 * ```
 */
export function listenToParent(handlers: ParentMessageHandlers): () => void {
  const onMessage = (event: MessageEvent) => {
    const message = decode(event.data);
    if (!message) return;

    const handler = handlers[message.name as WidgetEventName];
    if (handler) handler(message);
  };

  window.addEventListener('message', onMessage, false);
  return () => window.removeEventListener('message', onMessage, false);
}

/**
 * Send a message UP to the parent window. Low-level — prefer the `emit*` helpers.
 */
export function sendToParent(name: string, data: Record<string, unknown> = {}, widgetID?: string): void {
  const body: Record<string, unknown> = { name, data };
  if (widgetID !== undefined) body.widgetID = widgetID;

  if (typeof window !== 'undefined' && window.top) {
    window.top.postMessage(JSON.stringify(body), '*');
  }
}

/** Tell the parent how tall to render the widget's iframe. */
export function emitWidgetHeight(widgetID: string, height = 300): void {
  sendToParent('widget:height', { height }, widgetID);
}

/**
 * Ask the parent which conversation (session) is currently open.
 * The parent replies with a `widget:session` message — listen for it via
 * {@link listenToParent}.
 */
export function emitAcquireSession(widgetID: string, sessionID: string): void {
  sendToParent('widget:acquire-session', { sessionID }, widgetID);
}

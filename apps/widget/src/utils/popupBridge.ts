/**
 * popupBridge — opening and driving POPUPS on top of the Talqui Web App.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * WHAT IS A POPUP HERE?
 *
 * Besides the sidebar iframe (see src/utils/pluginBridge.ts), a plugin can ask the
 * Talqui Web App to open a *second*, modal iframe floating over the conversation —
 * a "popup". You trigger it by sending a `modal:show` event UP to the host with the
 * URL to load. The host opens that URL in its own modal iframe.
 *
 * The URL you pass points back at THIS widget's dev/prod server (same origin), e.g.
 * `https://<your-widget-host>/popup/order/flavor-vanilla`. So a popup is just another
 * route of this same app — here, the order form in `views/PopupOrderView.vue`.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * HOW THE POPUP GETS ITS CONTEXT
 *
 * The popup iframe does NOT take part in the sidebar's `widget:init` dialogue — it is
 * a separate frame. Instead, the host appends the context as query params when it opens
 * the URL: `?tenantID=&sessionID=&widgetID=&p-token=`. Read them with {@link readPopupContext}.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * THE THREE MESSAGES
 *
 *   • `modal:show`  (widget → host)  open a popup at a URL      → {@link openPopup}
 *   • `widget:height` (popup → host) resize the popup iframe    → {@link setPopupHeight}
 *   • close          (popup → host)  close the popup            → {@link closePopup}
 * ────────────────────────────────────────────────────────────────────────────
 */
import { emitWidgetHeight, sendToParent } from './pluginBridge';

/** Context the host appends to a popup's URL as query params. */
export interface PopupContext {
  token: string;
  tenantID: string;
  sessionID: string;
  widgetID: string;
}

/**
 * Read the popup's context from its own URL query string. Call this from inside a
 * popup view (e.g. PopupOrderView) to get the auth token and the widgetID needed to
 * resize/close the popup.
 */
export function readPopupContext(): PopupContext {
  const params = new URLSearchParams(window.location.search);
  return {
    token: params.get('p-token') ?? '',
    tenantID: params.get('tenantID') ?? '',
    sessionID: params.get('sessionID') ?? '',
    widgetID: params.get('widgetID') ?? '',
  };
}

/**
 * Open a popup — called from the MAIN sidebar widget (e.g. an "order" button), never
 * from inside a popup. Builds a URL to one of this app's `/popup/...` routes and asks
 * the host to show it. Pass ONLY path segments you control (`operation`/`refID`); the
 * host adds the `?tenantID=&sessionID=&widgetID=&p-token=` context itself.
 */
export function openPopup(options: {
  operation: string;
  refID?: string;
  title?: string;
  widgetID: string;
  size?: 'small' | 'medium' | 'large';
}): void {
  const { operation, refID, title = '', widgetID, size = 'medium' } = options;
  const path = refID ? `popup/${operation}/${encodeURIComponent(refID)}` : `popup/${operation}`;
  // BASE_URL is the path this app is served under (`/widget/`, see vite.config.ts).
  const url = `${window.location.origin}${import.meta.env.BASE_URL}${path}`;

  sendToParent('modal:show', { url, title, size }, widgetID);
}

/**
 * Tell the host how tall the popup's content is, so it can size the modal iframe.
 * Call from inside a popup view (usually after the content renders).
 */
export function setPopupHeight(widgetID: string, height: number): void {
  emitWidgetHeight(widgetID, height);
}

/**
 * Close the enclosing popup — call from inside a popup view (e.g. after a successful
 * order). Uses the host's self-close protocol.
 */
export function closePopup(widgetID: string): void {
  window.parent.postMessage(
    JSON.stringify({ type: 'proxy', payload: JSON.stringify({ widgetId: widgetID, action: 'modal-close' }) }),
    '*'
  );
}

export interface SettingsState {
  /** True until the widget has been initialized by the host (see App.vue). */
  isLoading: boolean;
  /** This widget instance's id, received in the `widget:init` message. */
  widgetID?: string;
  /** The current conversation session, received in the `widget:session` reply. */
  session?: Record<string, unknown>;
  /** The operator's `p-token`, from the iframe URL the host opened. Sent to the Plugin API as Bearer. */
  token: string;
  /** Email of the operator the Plugin API resolved from the token (`GET /me`). */
  operatorEmail: string;
}

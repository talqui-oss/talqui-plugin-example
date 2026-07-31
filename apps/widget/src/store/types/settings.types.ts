export interface SettingsState {
  /** True until the widget has been initialized by the host (see App.vue). */
  isLoading: boolean;
  /** This widget instance's id, received in the `widget:init` message. */
  widgetID?: string;
  /** The current conversation session, received in the `widget:session` reply. */
  session?: Record<string, unknown>;
}

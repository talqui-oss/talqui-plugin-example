/**
 * Plugin Manager Types
 *
 * Shapes for the connections that the Talqui Core RTM channel reports back
 * to the plugin. The boilerplate keeps `settings` as a generic record so
 * each plugin can typecast it to its own shape.
 */

export interface IPluginConnection {
  pluginURN: string;
  tenantID: string;
  pluginConnectionLabel: string | null;
  settings: Record<string, unknown>;
  lastHealthStatus: string;
  lastHealthCheckAt: string;
  nextHealthCheckAt: string;
  deadAt: null | string;
  sickAt: null | string;
  createdAt: string;
  updatedAt: string;
  pluginConnectionID: string;
  token: string;
}

export interface IPluginConnectionsResponse {
  data: {
    pluginConnections: IPluginConnection[];
  };
}

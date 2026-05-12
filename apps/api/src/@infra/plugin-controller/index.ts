/**
 * Plugin Controller — Talqui RTM bridge
 *
 * Maintains the SocketIO+REST connection with the Talqui Core RTM channel.
 * Talqui hands customers a set of credentials (`PLUGIN_ID`, `PLUGIN_TOKEN`,
 * `PLUGIN_URN`, `RTM_API_ADDRESS`, `REST_API_ADDRESS`) at subscription time;
 * once they are present in the environment, `index.ts` calls `Plugin.init()`
 * and this module:
 *
 *   - opens a WebSocket to the RTM endpoint (Basic-Plugin auth header),
 *   - periodically polls `/services/plugin/<PLUGIN_ID>/connections/` to keep
 *     a tenantID → connection map up to date,
 *   - emits `plugin:connect:tenants` / `plugin:disconnect:tenants` events so
 *     the Talqui Core knows which tenants are currently using this plugin,
 *   - re-emits every inbound RTM event through `EventEmitter` so the rest
 *     of the application can subscribe with `Plugin.on('<event>', handler)`.
 *
 * Use `Plugin.getConnection({ tenantID })` from anywhere in the application
 * to read the active settings for a given tenant.
 *
 * If you do not need the RTM bridge yet (e.g. local dev), leave the env vars
 * empty and `index.ts` will skip `Plugin.init()`.
 */
import socketio, { Socket } from 'socket.io-client';
import { EventEmitter } from 'events';
import axios, { Axios } from 'axios';

import { uuid } from '@/utils/uuid';
import { IPluginConnection, IPluginConnectionsResponse } from './@types/plugin-manager.types';

class Plugin extends EventEmitter {
  private RTM_API: Socket;
  private REST_API: Axios;
  private connectedTenants: string[] = [];
  private connections: Record<string, IPluginConnection> = {};
  private poolingIntervalMs: number = 60000;
  private scanInterval: NodeJS.Timeout | null = null;
  private token: string;

  constructor() {
    super();

    this.poolingIntervalMs = Number(process?.env?.POOLING_INTERVAL || 60000);
    this.token = `Plugin ${Buffer.from(process.env.PLUGIN_ID + ':' + process.env.PLUGIN_TOKEN, 'utf8').toString('base64')}`;
  }

  /**
   * Plugin Initialization
   */
  init(): void {
    this.RTM_API = socketio(process.env.RTM_API_ADDRESS, {
      path: '/socket/',
      query: {
        affinity: uuid(), // Spread the load across different socket instances
      },
      transports: ['websocket'],
      timeout: 10000,
      reconnection: true,
      reconnectionDelay: 5000,
      reconnectionDelayMax: 10000,
      randomizationFactor: 0.75,
      auth: {
        Authorization: this.token,
      },
    });

    this.REST_API = axios.create({
      baseURL: process.env.REST_API_ADDRESS,
      timeout: 15000,
      headers: {
        Authorization: this.token,
        'Content-Type': 'application/json',
      },
    });

    this.RTM_API.on('connect_error', (err) => {
      console.warn('[plugin] RtmConnectError', err);
    });

    this.bindEvents();
  }

  /**
   * Used to start listening connection events after setup of RTM
   */
  bindEvents(): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    this.RTM_API.on('connect', () => {
      console.log('[plugin] PluginConnected');

      self.checkConnections();

      if (self.scanInterval) {
        clearInterval(self.scanInterval);
        self.scanInterval = null;
      }

      self.scanInterval = setInterval(self.checkConnections.bind(self), self.poolingIntervalMs);
      this.emit('plugin:connected');
    });

    this.RTM_API.on('reconnect', () => {
      console.log('[plugin] PluginReconnected');
      this.emit('PluginReconnected');
      this.connectedTenants = [];
    });

    this.RTM_API.on('disconnect', () => {
      console.log('[plugin] PluginDisconnected');
      this.emit('PluginDisconnected');

      if (self.scanInterval) {
        clearInterval(self.scanInterval);
        self.scanInterval = null;
      }

      this.connectedTenants = [];
    });

    this.RTM_API.onAny((eventName, payload) => {
      this.emit(eventName, payload);
    });
  }

  async checkConnections(): Promise<void> {
    try {
      const { data } = await this.REST_API.get<IPluginConnectionsResponse>(
        `/services/plugin/${process.env.PLUGIN_ID}/connections/`
      );

      this.ensureConnections({
        connections: data?.data?.pluginConnections ?? [],
      });
    } catch (error) {
      console.error('[plugin] PluginsAgentError', error);
    }
  }

  ensureConnections({ connections }: { connections: IPluginConnection[] }): void {
    const connectedTenantIDs: string[] = [];
    this.connections = connections.reduce((acc, item) => {
      connectedTenantIDs.push(item.tenantID);
      acc[item.tenantID] = item;
      return acc;
    }, {});

    this.ensureConnection({ connectedTenantIDs });
  }

  ensureConnection({ connectedTenantIDs }: { connectedTenantIDs: string[] }): void {
    /**
     * Disconecting tenants which aren't using plugin anymore
     */
    if (this.connectedTenants.length > 0) {
      const tenantsToDisconnect = this.connectedTenants.filter((tenantID) => {
        return !connectedTenantIDs.includes(tenantID);
      });

      if (tenantsToDisconnect.length > 0) {
        this.RTM_API.emit('plugin:disconnect:tenants', {
          tenantIDs: tenantsToDisconnect,
          pluginURN: process.env.PLUGIN_URN,
        });
      }
    }

    this.RTM_API.emit('plugin:connect:tenants', {
      tenantIDs: connectedTenantIDs,
      pluginURN: process.env.PLUGIN_URN,
    });

    this.connectedTenants = connectedTenantIDs;
  }

  getConnection({ tenantID }: { tenantID: string }): IPluginConnection | null {
    return this.connections[tenantID] || null;
  }
}

export default new Plugin();

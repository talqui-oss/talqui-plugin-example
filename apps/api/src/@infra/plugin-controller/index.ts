/**
 * Plugin Controller — Talqui RTM bridge
 *
 * Maintains the SocketIO + REST connection with the Talqui platform. It starts
 * only after the plugin is registered (see `hasPlatformCredential` in
 * `@/@infra/adapters/talquiAuthorization`); `index.ts` then calls
 * `Plugin.init()` and this module:
 *
 *   - opens a WebSocket to the RTM endpoint; the handshake credential is a
 *     callback, so every (re)connection sends the current access token (it
 *     lives 1 hour),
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
 * Log hygiene: never log a raw error here. Axios and socket errors carry the
 * credential; use `describeError`.
 */
import socketio, { Socket } from 'socket.io-client';
import { EventEmitter } from 'events';
import axios, { Axios } from 'axios';

import { uuid } from '@/utils/uuid';
import { describeError } from '@/utils/describeError';
import { talquiAuthorization, withTalquiAuthorization } from '@/@infra/adapters/talquiAuthorization';
import { IPluginConnection, IPluginConnectionsResponse } from './@types/plugin-manager.types';

class Plugin extends EventEmitter {
  private RTM_API: Socket;
  private REST_API: Axios;
  private connectedTenants: string[] = [];
  private connections: Record<string, IPluginConnection> = {};
  private poolingIntervalMs: number = 60000;
  private scanInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();

    this.poolingIntervalMs = Number(process?.env?.POOLING_INTERVAL || 60000);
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
      // A function, not a value: every (re)connection sends the current credential.
      auth: (cb) => {
        talquiAuthorization()
          .then((Authorization) => cb({ Authorization }))
          .catch((err) => {
            console.error('[plugin] RtmAuthorizationFailed', { message: err?.message });
            cb({});
          });
      },
    });

    // `Authorization` is set per request, and a 401 triggers one token refresh + retry.
    this.REST_API = withTalquiAuthorization(
      axios.create({
        baseURL: process.env.REST_API_ADDRESS,
        timeout: 15000,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    this.RTM_API.on('connect_error', (err) => {
      const { name, message } = describeError(err);
      console.warn('[plugin] RtmConnectError', { name, message });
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
      console.log('[plugin] RtmEventReceived', { event: eventName, tenantID: payload?.tenantID ?? null });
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
      const { name, message, status } = describeError(error);
      console.error('[plugin] PluginsAgentError', { name, message, status });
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

    if (connectedTenantIDs.join() !== this.connectedTenants.join()) {
      console.log('[plugin] PluginConnectionsSynced', { tenantIDs: connectedTenantIDs });
    }
    this.connectedTenants = connectedTenantIDs;
  }

  getConnection({ tenantID }: { tenantID: string }): IPluginConnection | null {
    return this.connections[tenantID] || null;
  }
}

export default new Plugin();

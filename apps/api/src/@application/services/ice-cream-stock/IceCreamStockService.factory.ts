/**
 * IceCreamStockService Factory
 *
 * Pattern: Factory Method.
 *
 * The factory is the ONLY place that knows which concrete provider to
 * instantiate. Use cases, controllers and MCP tools call `create()` and
 * receive a service typed as the abstract class.
 *
 * The public boilerplate ships with a single InMemory provider so the demo
 * runs without external infrastructure. To plug a real provider:
 *
 *   1. Build an adapter under `src/@infra/adapters/<your-domain>/`.
 *   2. Build a service implementation that wraps the adapter and returns
 *      domain entities (e.g. `HttpIceCreamStockService`).
 *   3. Add a new `case` to the switch below, keyed by an env var of your own (e.g.
 *      `STOCK_PROVIDER`) or by something inside `_pluginConnection.settings`
 *      when you need per-tenant configuration. Do not key it by `PLUGIN_URN`:
 *      that is the identity Talqui assigns at registration.
 *
 * Keep the function pure — no I/O, no async work, no logging. Anything
 * heavier belongs inside the adapter/service it returns.
 */
import { IIceCreamStockService } from './IceCreamStockService.abstract';
import { InMemoryIceCreamStockService } from './IceCreamStockService.InMemory';
import { IPluginConnection } from '@/@infra/plugin-controller/@types/plugin-manager.types';

export class IceCreamStockServiceFactory {
  static create(_pluginConnection?: IPluginConnection): IIceCreamStockService {
    /*
     * For now the boilerplate always returns the in-memory implementation.
     * Real plugins would `switch` on an env var of their own (or read from
     * `_pluginConnection.settings`) and return the appropriate provider.
     */
    return new InMemoryIceCreamStockService();
  }
}

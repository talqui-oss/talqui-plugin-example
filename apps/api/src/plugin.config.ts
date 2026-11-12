/**
 * Plugin identity, served at `/.well-known/talqui-plugin`.
 *
 * Registering the plugin means pointing Talqui at that address: the platform reads these fields and
 * answers with the credentials block for `.env`. Edit them before you register; after a later change,
 * restart the API and press "Sync" on the plugin in Talqui.
 */
import { IPluginConfig } from '@/@infra/plugin/@types/plugin.types';

/** Public https origin of this API, no trailing slash (e.g. `https://plugin.example.com`). */
const publicURL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');

const config: IPluginConfig = {
  /** Informative only: the platform generates the real plugin ID at registration. */
  id: 'plugin-ice-cream-shop',
  /** Lowercase, hyphens, at most 40 characters. Becomes part of the URN and can never change. */
  slug: 'ice-cream-shop',
  name: 'Ice Cream Shop',
  summary: 'Demo plugin: flavors, stock and orders of an ice cream shop.',
  description:
    'Example Talqui plugin. Checks the ice cream stock from a workflow or a chatbot flow and shows the catalog next to the conversation.',
  /** Served by this API from `public/icon.svg`; replace the file with your own. */
  icon: '/.talqui/assets/icon.svg',
  category: 'commerce',
  /**
   * Iframes Talqui embeds, https only. The widget build (`apps/widget`) is served by this API under
   * `/widget/`. Without `PUBLIC_URL` no widget is declared. Changing it needs a restart and a "Sync".
   */
  surfaces: { settings: null, widget: publicURL ? `${publicURL}/widget/` : null },
  configurable: false,
  multipleConnections: false,
  /**
   * Where `src/index.ts` mounts the MCP server. The registration stores `<manifest origin>/mcp` as the
   * plugin's MCP address; remove this line (then restart and "Sync") to offer no MCP tools.
   */
  mcp: { path: '/mcp' },
};

export default config;

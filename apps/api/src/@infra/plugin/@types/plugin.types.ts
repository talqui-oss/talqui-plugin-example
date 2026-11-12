/**
 * Types of the Talqui plugin surface (manifest, capabilities, invoke caller).
 */
import type { z } from 'zod';

import type { invocationResultSchema, manifestSchema, pluginIdentityFieldsSchema } from '../manifest';

/** What `src/plugin.config.ts` declares. */
export type IPluginConfig = z.infer<typeof pluginIdentityFieldsSchema> & {
  category: IManifest['plugin']['category'];
  /** Where this API serves its MCP server, relative to the manifest origin (`{ path: '/mcp' }`). */
  mcp?: { path: string };
};

export type IManifest = z.infer<typeof manifestSchema>;

export type ICapabilityResult = z.infer<typeof invocationResultSchema>;

export interface ICapabilityContext {
  tenantID: string;
  inputs: Record<string, unknown>;
  /** Conversation data the platform sends along (`reads`). */
  context: Record<string, unknown>;
}

/** One chatbot block or workflow step this plugin offers. */
export interface ICapability {
  /** kebab-case; with `version`, fixed forever once a flow uses it. */
  id: string;
  version: number;
  label: string;
  description: string;
  /** Zod object; published as JSON Schema in the manifest and enforced on every invoke. */
  inputs: z.ZodType<Record<string, unknown>>;
  /** Branches the flow builder shows; `execute` must answer one of these ids. */
  outputs: { id: string; label: string }[];
  /** `session.<name>` / `contact.<name>` variables `execute` may write. */
  writes: string[];
  timeoutMs: number;
  execute(ctx: ICapabilityContext): Promise<ICapabilityResult>;
}

/** Who invoked a capability, as the Talqui auth service answered. */
export interface IInvokeCaller {
  kind: 'service' | 'plugin';
  sub: string;
  aud: string;
  tenantID: string;
}

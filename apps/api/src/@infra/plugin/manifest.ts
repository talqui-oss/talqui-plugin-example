/**
 * Talqui discovery manifest (`manifestVersion: 1`)
 *
 * MIRRORS `@talqui-chat/plugin-sdk` 0.4.0 (`src/manifest/index.ts` and `src/manifest/hash.ts`).
 * This is a hand-kept copy: the SDK is not on the public npm registry, and this example must install
 * from it alone. Review this file whenever the SDK changes its manifest, and bump the version above.
 *
 * Known differences from the SDK schema, all on the permissive side of a document the platform
 * validates again with the real schema:
 *   - a capability `icon` is any string here (the SDK only accepts its design-system icon names);
 *   - a plugin URN is checked by shape only (the SDK also refuses platform service names).
 */
import { createHash } from 'crypto';
import { z } from 'zod';

import { ICapability, IManifest, IPluginConfig } from './@types/plugin.types';

export const MANIFEST_VERSION = 1 as const;
export const MIRRORED_SDK_VERSION = '0.4.0';
export const MANIFEST_MEDIA_TYPE = 'application/talqui-plugin+json';
export const WELL_KNOWN_PATH = '/.well-known/talqui-plugin';
export const ICON_PATH = '/.talqui/assets/icon.svg';
export const PRE_INSTALL_PATH = '/.talqui/install-hooks/pre';
export const MAX_TIMEOUT_MS = 20_000;
export const MAX_VARIABLES_PER_SCOPE = 20;
export const RESERVED_OUTPUT_ID = 'error';

export const PLUGIN_CATEGORIES = [
  'channels',
  'automation',
  'crm',
  'support',
  'isp',
  'scheduling',
  'commerce',
  'location',
  'tools',
] as const;
export const CHATBOT_BLOCK_CATEGORIES = ['message', 'session', 'contact', 'logic'] as const;
export const WORKFLOW_STEP_CATEGORIES = ['action', 'logic'] as const;
export const CAPABILITY_KINDS = ['chatbot-blocks', 'workflow-steps'] as const;

const kebabID = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be kebab-case (lowercase letters, digits and hyphens)');
const httpsURL = z.url({ protocol: /^https$/ });
const variablePath = z
  .string()
  .regex(/^(session|contact)\.[A-Za-z_][A-Za-z0-9_]*$/, 'must be `session.<name>` or `contact.<name>`');
const readPath = z.string().regex(/^(session|contact)(\.[A-Za-z_][A-Za-z0-9_]*)+$/);

/** `urn:talqui:<slug>:<major>`, or `urn:talqui:<slug>:<major>:<ownerTenantID>` once registered. */
const PLUGIN_URN = /^urn:talqui:[a-z0-9]+(-[a-z0-9]+)*:\d+(:[a-z0-9-]+)?$/;

export const pluginIdentityFieldsSchema = z.object({
  id: z.string().min(1),
  slug: kebabID,
  name: z.string().min(1),
  summary: z.string().min(1),
  description: z.string().min(1),
  icon: z.string().min(1),
  category: z.enum(PLUGIN_CATEGORIES).optional(),
  developer: z
    .object({ name: z.string().min(1).optional(), email: z.email().optional(), website: httpsURL.optional() })
    .optional(),
  support: z.object({ email: z.email().optional(), url: httpsURL.optional() }).optional(),
  links: z
    .object({ website: httpsURL.optional(), privacyPolicy: httpsURL.optional(), termsOfService: httpsURL.optional() })
    .optional(),
  surfaces: z.object({ settings: httpsURL.nullable(), widget: httpsURL.nullable() }).optional(),
  configurable: z.boolean().optional(),
  multipleConnections: z.boolean().optional(),
  events: z.record(z.string().min(1), httpsURL).optional(),
});

export const pluginIdentitySchema = pluginIdentityFieldsSchema.extend({
  urn: z.string().regex(PLUGIN_URN, 'must be a plugin URN'),
  version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, 'must be semver'),
  sdkVersion: z.string().min(1),
  category: z.enum(PLUGIN_CATEGORIES),
});

export const outputSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9]+(_[a-z0-9]+)*$/, 'must be snake_case')
    .refine((id) => id !== RESERVED_OUTPUT_ID, `\`${RESERVED_OUTPUT_ID}\` is reserved for the platform`),
  label: z.string().min(1),
  description: z.string().optional(),
});

const capabilityBaseSchema = z.object({
  id: kebabID,
  version: z.number().int().positive(),
  latest: z.boolean(),
  status: z.enum(['active', 'deprecated']),
  label: z.string().min(1),
  description: z.string().min(1),
  icon: z.string().optional(),
  inputs: z.record(z.string(), z.unknown()),
  outputs: z.array(outputSchema).min(1),
  writes: z.array(variablePath),
  timeoutMs: z.number().int().positive().max(MAX_TIMEOUT_MS),
  upgrade: z
    .object({ outputs: z.record(z.string(), z.string()).optional(), inputs: z.record(z.string(), z.string()).optional() })
    .optional(),
  path: z.string().startsWith('/'),
});

export const chatbotBlockManifestSchema = capabilityBaseSchema.extend({
  category: z.enum(CHATBOT_BLOCK_CATEGORIES),
  reads: z.array(readPath),
  supportsReceive: z.boolean(),
});

export const workflowStepManifestSchema = capabilityBaseSchema.extend({
  category: z.enum(WORKFLOW_STEP_CATEGORIES),
  reads: z.array(readPath),
});

const installHookManifestSchema = z.object({ path: z.string().startsWith('/') }).nullable();

/** The plugin's MCP server, on the same origin as the manifest. `//host` is refused: another origin. */
export const mcpManifestSchema = z.object({
  path: z.string().regex(/^\/(?!\/)/, 'must be a path starting with `/`'),
});

export const manifestSchema = z
  .object({
    manifestVersion: z.literal(MANIFEST_VERSION),
    hash: z.string().startsWith('sha256-'),
    plugin: pluginIdentitySchema,
    install: z.object({ preInstall: installHookManifestSchema, postInstall: installHookManifestSchema }),
    capabilities: z.object({
      chatbotBlocks: z.array(chatbotBlockManifestSchema),
      workflowSteps: z.array(workflowStepManifestSchema),
    }),
    mcp: mcpManifestSchema.optional(),
  })
  .superRefine((manifest, ctx) => {
    for (const [key, list] of Object.entries(manifest.capabilities)) {
      const seen = new Set<string>();
      for (const capability of list) {
        const ref = `${capability.id}@${capability.version}`;
        if (seen.has(ref)) ctx.addIssue({ code: 'custom', path: ['capabilities', key], message: `duplicated ${ref}` });
        seen.add(ref);
        const outputs = new Set<string>();
        for (const output of capability.outputs) {
          if (outputs.has(output.id)) {
            ctx.addIssue({ code: 'custom', path: ['capabilities', key], message: `${ref}: duplicated output ${output.id}` });
          }
          outputs.add(output.id);
        }
      }
    }
  });

/** Body the platform posts to `POST /.talqui/:kind/:id/execute`. */
export const invocationRequestSchema = z.object({
  version: z.number().int().positive(),
  tenantID: z.string().min(1),
  pluginConnectionID: z.string().min(1).nullish(),
  inputs: z.record(z.string(), z.unknown()).default({}),
  context: z.record(z.string(), z.unknown()).default({}),
});

const variablesScopeSchema = z
  .record(z.string(), z.string())
  .refine((scope) => Object.keys(scope).length <= MAX_VARIABLES_PER_SCOPE, {
    message: `at most ${MAX_VARIABLES_PER_SCOPE} variables per scope`,
  });

/** What a capability answers. This example has no `wait`/`messages` (chatbot blocks with `receive`). */
export const invocationResultSchema = z.object({
  output: z.string().min(1),
  variables: z.object({ session: variablesScopeSchema.optional(), contact: variablesScopeSchema.optional() }).optional(),
});

/** Content hash of a manifest: `sha256-<base64>` over a key-sorted JSON. */
const stableStringify = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object)
      .filter((key) => object[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(object[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
};

export const hashOf = (value: unknown): string =>
  `sha256-${createHash('sha256').update(stableStringify(value)).digest('base64')}`;

/** JSON Schema of a capability's inputs, the way the SDK build emits it (no `$schema`). */
const inputsJSONSchema = (inputs: z.ZodType): Record<string, unknown> => {
  const jsonSchema: Record<string, unknown> = { ...z.toJSONSchema(inputs) };
  delete jsonSchema.$schema;
  return jsonSchema;
};

const capabilityManifest = (kind: (typeof CAPABILITY_KINDS)[number], capability: ICapability) => ({
  id: capability.id,
  version: capability.version,
  latest: true,
  status: 'active' as const,
  label: capability.label,
  description: capability.description,
  inputs: inputsJSONSchema(capability.inputs),
  outputs: capability.outputs,
  writes: capability.writes,
  timeoutMs: capability.timeoutMs,
  path: `/.talqui/${kind}/${capability.id}`,
  reads: [],
});

/**
 * The served manifest. `plugin.urn` is `PLUGIN_URN` once the plugin is registered (the platform assigns
 * `urn:talqui:<slug>:<major>:<tenantID>`; serving another URN makes the sync warn `manifest_urn_mismatch`
 * and Workflows ignore the capabilities), and `urn:talqui:<slug>:0` before that. Throws when invalid.
 */
export const buildManifest = (
  config: IPluginConfig,
  capabilities: { chatbotBlocks: ICapability[]; workflowSteps: ICapability[] },
  version: string
): IManifest => {
  // `mcp` is declared with the identity but sits at the manifest root, like `install`.
  const { mcp, ...identity } = config;
  const hashable = {
    manifestVersion: MANIFEST_VERSION,
    plugin: {
      ...identity,
      urn: process.env.PLUGIN_URN || `urn:talqui:${config.slug}:0`,
      version,
      sdkVersion: MIRRORED_SDK_VERSION,
    },
    install: { preInstall: { path: PRE_INSTALL_PATH }, postInstall: null },
    capabilities: {
      chatbotBlocks: capabilities.chatbotBlocks.map((capability) => ({
        ...capabilityManifest('chatbot-blocks', capability),
        category: 'contact' as const,
        supportsReceive: false,
      })),
      workflowSteps: capabilities.workflowSteps.map((capability) => ({
        ...capabilityManifest('workflow-steps', capability),
        category: 'action' as const,
      })),
    },
    // Absent when not declared, so a manifest without MCP keeps its hash.
    ...(mcp ? { mcp } : {}),
  };
  return manifestSchema.parse({ ...hashable, hash: hashOf(hashable) });
};

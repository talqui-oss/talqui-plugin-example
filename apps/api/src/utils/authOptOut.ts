/**
 * Local-development opt-outs of inbound authentication. Everything is closed by default; each variable
 * below opens one surface to ANYONE when set to exactly "true".
 */
const OPT_OUTS = {
  WIDGET_AUTH_DISABLED: 'the /v1 routes',
  MCP_AUTH_DISABLED: 'POST /mcp',
} as const;

export const authDisabled = (name: keyof typeof OPT_OUTS): boolean => process.env[name] === 'true';

/**
 * Run once at boot. An opt-out is refused (the boot fails, it is never silently ignored) in production
 * and on a registered plugin, and announced loudly otherwise.
 */
export const assertAuthOptOuts = (registered: boolean): void => {
  for (const [name, surface] of Object.entries(OPT_OUTS)) {
    if (process.env[name] !== 'true') continue;
    if (process.env.NODE_ENV === 'production' || registered) {
      throw new Error(
        `${name} is not allowed ${registered ? 'on a registered plugin' : 'with NODE_ENV=production'}: it opens ${surface} to anyone. Remove it.`
      );
    }
    const state = name === 'WIDGET_AUTH_DISABLED' ? 'WidgetAuthDisabled' : 'McpAuthDisabled';
    console.warn(`[server] WARNING ${state}: ${name}=true opens ${surface} to ANYONE. Local development only.`);
  }
};

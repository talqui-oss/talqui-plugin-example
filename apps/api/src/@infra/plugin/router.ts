/**
 * Talqui plugin routes — everything the platform itself calls on this API:
 *
 *   GET  /.well-known/talqui-plugin       the discovery manifest (read at registration and on "Sync")
 *   GET  /.talqui/assets/icon.svg         the plugin icon (loaded by the Talqui Web App, another origin)
 *   POST /.talqui/install-hooks/pre       install hook, called once by the registration
 *   POST /.talqui/:kind/:id/execute       a chatbot block or workflow step (guarded, see invoke-guard.ts)
 *   GET  /widget/*                        the sidebar widget build, embedded as an iframe
 *
 * Mounted BEFORE `helmet()` (see `src/server/http-server.ts`): helmet's defaults would stop the Web App
 * from loading the icon (`Cross-Origin-Resource-Policy: same-origin`) and from embedding the widget
 * (`X-Frame-Options`). These routes work with no credential at all, except the invoke, which is then
 * refused.
 */
import { existsSync } from 'fs';
import path from 'path';
import express, { Router } from 'express';
import { z } from 'zod';

import { CapabilityNotFoundError, GatewayTimeoutError, InternalServerError } from '@/@application/errors/errors';
import pluginConfig from '@/plugin.config';
import pkg from '@/utils/package';
import { capabilities } from './capabilities';
import { authenticateInvoke } from './invoke-guard';
import {
  buildManifest,
  invocationRequestSchema,
  invocationResultSchema,
  MANIFEST_MEDIA_TYPE,
  PRE_INSTALL_PATH,
  WELL_KNOWN_PATH,
} from './manifest';
import { ICapability } from './@types/plugin.types';

const BY_KIND: Record<string, ICapability[]> = {
  'chatbot-blocks': capabilities.chatbotBlocks,
  'workflow-steps': capabilities.workflowSteps,
};

const installHookSchema = z.object({ tenant: z.object({ tenantID: z.string().min(1) }) });

const withTimeout = <T>(work: Promise<T>, timeoutMs: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new GatewayTimeoutError({ message: 'The capability exceeded its timeout.' })),
      timeoutMs
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

export const buildTalquiPluginRouter = (): Router => {
  const router = Router();

  // Built once: an invalid plugin.config.ts or PUBLIC_URL fails the boot, not the registration.
  const manifest = buildManifest(pluginConfig, capabilities, pkg.get().version);
  const body = JSON.stringify(manifest);
  const etag = `"${manifest.hash}"`;

  router.get(WELL_KNOWN_PATH, (req, res) => {
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=300');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.status(200).type(MANIFEST_MEDIA_TYPE).send(body);
  });

  router.get('/.talqui/assets/icon.svg', (_req, res) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.sendFile('icon.svg', { root: path.resolve('public'), maxAge: '1d' }, (error) => {
      if (error && !res.headersSent) res.status(404).end();
    });
  });

  /**
   * Install hook. The registration calls it once, right after it creates the plugin, so it arrives
   * BEFORE this API has any credential and cannot be authenticated: treat the body as untrusted and
   * do nothing sensitive here. A JSON object answer is merged into the connection settings. The path
   * must stay on the same origin as the discovery address, or the registration refuses the manifest.
   */
  router.post(PRE_INSTALL_PATH, (req, res, next) => {
    try {
      const { tenant } = installHookSchema.parse(req.body);
      console.log('[talqui] InstallHookReceived', { phase: 'pre', tenantID: tenant.tenantID });
      res.status(200).json({});
    } catch (error) {
      next(error);
    }
  });

  router.post('/.talqui/:kind/:id/execute', async (req, res, next) => {
    const { kind, id } = req.params;
    const startedAt = Date.now();
    try {
      const caller = await authenticateInvoke(req.headers.authorization, req.body);
      console.log('[talqui] CapabilityCaller', { capability: `${kind}/${id}`, ...caller });

      const request = invocationRequestSchema.parse(req.body);
      const capability = BY_KIND[kind]?.find((item) => item.id === id && item.version === request.version);
      if (!capability)
        throw new CapabilityNotFoundError({ message: `Unknown capability ${kind}/${id}@${request.version}.` });

      const inputs = capability.inputs.parse(request.inputs);
      const result = invocationResultSchema.parse(
        await withTimeout(
          capability.execute({ tenantID: request.tenantID, inputs, context: request.context }),
          capability.timeoutMs
        )
      );
      if (!capability.outputs.some((output) => output.id === result.output)) {
        throw new InternalServerError({
          message: `Output "${result.output}" is not declared by ${id}@${capability.version}.`,
        });
      }

      console.log('[talqui] CapabilityCompleted', {
        capability: `${kind}/${id}`,
        output: result.output,
        durationMs: Date.now() - startedAt,
      });
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  // The widget build, when present (`pnpm build` at the repo root, or the Docker image).
  const widgetDir = path.resolve('../widget/dist');
  if (existsSync(widgetDir)) {
    router.use('/widget', express.static(widgetDir), (_req, res) => {
      res.sendFile('index.html', { root: widgetDir });
    });
  }

  return router;
};

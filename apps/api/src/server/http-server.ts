/**
 * Minimal Express HTTP server factory for the public plugin boilerplate.
 *
 * Pipeline order (fixed):
 *   1. Disable x-powered-by
 *   2. Set app.locals
 *   3. express.json() parser
 *   3b. `beforeHelmet` routers (the Talqui plugin routes: manifest, icon, widget iframe)
 *   4. helmet() + cors()
 *   5. Context injection (req.context = {})
 *   6. Health endpoints
 *   7. Consumer routes
 *   8. catchError middleware
 *   9. notFound handler
 */
import http from 'http';
import express, { Express, Router, RequestHandler } from 'express';
import helmet from 'helmet';
import cors from 'cors';

import { ICatchErrorDeps, IHealthEndpointConfig } from './types';
import { buildHealthEndpoints } from './health';
import { createCatchErrorMiddleware, notFoundHandler, contextInjection } from './error-middleware';

export interface IHttpServerConfig {
  routes: Router | Array<{ path: string; router: Router }>;
  errorHandler: ICatchErrorDeps;
  health?: IHealthEndpointConfig;
  port?: number | string;
  locals?: Record<string, unknown>;
  jsonOptions?: { type?: string | string[]; limit?: string | number };
  extraMiddlewares?: RequestHandler[];
  /** Mounted before helmet(): routes that other origins must be able to load or embed. */
  beforeHelmet?: RequestHandler[];
}

export class HttpServer {
  private app: Express;
  private server: http.Server | null = null;
  private config: IHttpServerConfig;

  private constructor(config: IHttpServerConfig) {
    this.config = config;
    this.app = express();
    this.setup();
  }

  static init(config: IHttpServerConfig): HttpServer {
    return new HttpServer(config);
  }

  private setup(): void {
    const { config, app } = this;

    app.disable('x-powered-by');

    if (config.locals) {
      Object.assign(app.locals, config.locals);
    }

    const jsonType = config.jsonOptions?.type ?? ['application/json', 'application/json-rpc'];
    const jsonLimit = config.jsonOptions?.limit;
    app.use(express.json({ type: jsonType, ...(jsonLimit ? { limit: jsonLimit } : {}) }));

    for (const mw of config.beforeHelmet ?? []) {
      app.use(mw);
    }

    app.use(helmet());
    app.use(cors());

    if (config.extraMiddlewares) {
      for (const mw of config.extraMiddlewares) {
        app.use(mw);
      }
    }

    app.use(contextInjection);
    app.use(buildHealthEndpoints(config.health));

    if (Array.isArray(config.routes)) {
      for (const route of config.routes) {
        app.use(route.path, route.router);
      }
    } else {
      app.use(config.routes);
    }
  }

  listen(callback?: () => void): http.Server {
    this.app.use(createCatchErrorMiddleware(this.config.errorHandler));
    this.app.use(notFoundHandler);

    const port = this.config.port ?? process.env.PORT ?? 3000;
    this.server = new http.Server(this.app);

    this.server.listen(port, () => {
      console.log(`[server] Listening on port ${port} (env=${process.env.NODE_ENV ?? 'development'})`);
      if (callback) callback();
    });

    return this.server;
  }

  getApp(): Express {
    return this.app;
  }

  getServer(): http.Server | null {
    return this.server;
  }
}

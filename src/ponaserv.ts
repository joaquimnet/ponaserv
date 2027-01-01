import { Router, Express } from 'express';
import { toString as root } from 'app-root-path';
import { join } from 'path';

import { requireFiles, getRoutes } from './functions';

export interface PonaservOptions {
  /**
   * Absolute path to services directory.
   */
  services?: string;
  /**
   * Discover services from the directory on startup. Defaults to true.
   */
  autoload?: boolean;
  /**
   * 404 handler.
   */
  404?: (req, res) => void;
  /**
   * Log debug messages.
   */
  debug?: boolean;
}

export async function ponaserv(app: Express, options: PonaservOptions = {}) {
  const e404 =
    options[404] && typeof options[404] === 'function'
      ? options[404]
      : (req, res) => res.status(404).json({ message: 'Not found' });

  // Keep services registered after startup ahead of the fallback handler.
  const servicesRouter = Router();
  const loadedServices: string[] = [];

  function loadService<T extends { name: string; routes?: Record<string, string> }>(service: T) {
    if (options.debug) {
      console.log(`PONA > Loading service ${service.name}`);
      if (loadedServices.includes(service.name)) {
        console.log(
          `PONA > ERROR: Service ${service.name} already loaded. Please change the name to be unique.`,
        );
        return;
      }
    }

    if (!service.routes) {
      return;
    }

    const routes = getRoutes(service);

    if (!routes.length) {
      return;
    }

    const router = Router();
    routes.forEach((route) => {
      if (options.debug) {
        console.log(`PONA > Loading route ${route.method.toUpperCase()} ${route.args[0]}`);
      }
      router[route.method](...route.args);
    });
    servicesRouter.use(router);
    if (options.debug) {
      loadedServices.push(service.name);
    }
  }

  if (options.autoload !== false) {
    const services = await requireFiles(options.services || join(root(), 'services'));
    services.forEach(loadService);
  }

  app.use(servicesRouter);
  app.use(e404);
  return { loadService };
}

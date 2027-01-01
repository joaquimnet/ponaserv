import { once } from 'events';
import { get, IncomingMessage } from 'http';
import type { AddressInfo } from 'net';
import express = require('express');
import { afterEach, expect, test, vi } from 'vitest';

import ponaserv from '../src';
import * as functions from '../src/functions';

afterEach(() => {
  vi.restoreAllMocks();
});

async function request(app: express.Express, path: string) {
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    const response = await new Promise<IncomingMessage>((resolve, reject) => {
      get({ host: '127.0.0.1', port, path, agent: false }, resolve).on('error', reject);
    });
    let body = '';
    for await (const chunk of response) body += chunk;
    return { status: response.statusCode, body };
  } finally {
    server.close();
  }
}

const hello = {
  name: 'hello',
  routes: { 'GET /hello': 'greet' },
  actions: {
    greet(req, res) {
      res.send(this.message());
    },
  },
  methods: {
    message() {
      return 'hello';
    },
  },
};

test('disables discovery and serves manually loaded routes before the custom 404', async () => {
  const discover = vi.spyOn(functions, 'requireFiles').mockResolvedValue([]);
  const app = express();
  const server = await ponaserv(app, {
    autoload: false,
    404: (req, res) => res.status(404).send('missing'),
  });
  expect(discover).not.toHaveBeenCalled();
  server.loadService(hello);
  expect(await request(app, '/hello')).toEqual({ status: 200, body: 'hello' });
  expect(await request(app, '/other')).toEqual({ status: 404, body: 'missing' });
});

test('still discovers services by default and accepts additional services', async () => {
  const discover = vi.spyOn(functions, 'requireFiles').mockResolvedValue([hello]);
  const app = express();
  const { loadService } = await ponaserv(app, { services: '/services' });
  expect(discover).toHaveBeenCalledWith('/services');
  loadService({
    name: 'manual',
    routes: { 'GET /manual': 'show' },
    actions: { show: { handler: (req, res) => res.send('manual') } },
  });
  expect((await request(app, '/hello')).body).toBe('hello');
  expect((await request(app, '/manual')).body).toBe('manual');
  expect((await request(app, '/other')).status).toBe(404);
});

test('can retry a failed manual registration in debug mode', async () => {
  vi.spyOn(functions, 'requireFiles').mockResolvedValue([]);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const app = express();
  const { loadService } = await ponaserv(app, { autoload: false, debug: true });
  expect(() => loadService({ ...hello, actions: {} })).toThrow('Handler for action greet');
  loadService(hello);
  expect((await request(app, '/hello')).body).toBe('hello');
});

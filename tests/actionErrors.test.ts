import { expect, test, vi } from 'vitest';
import { getRoutes } from '../src/functions';

function routeHandler(action) {
  const [route] = getRoutes({
    name: 'users',
    routes: { 'GET /users': 'list' },
    actions: { list: action },
  });
  return route.args[1];
}

test('forwards a rejected action to Express once', async () => {
  const error = new Error('Cannot load users');
  const next = vi.fn();
  const handler = routeHandler({
    async handler() {
      throw error;
    },
  });

  await handler({}, {}, next);

  expect(next).toHaveBeenCalledTimes(1);
  expect(next).toHaveBeenCalledWith(error);
});

test('a rejection without a reason still enters error handling', async () => {
  const next = vi.fn();
  const handler = routeHandler(() => Promise.reject());

  await handler({}, {}, next);

  expect(next).toHaveBeenCalledWith(expect.any(Error));
});

test('does not call next after an action handles the response', async () => {
  const next = vi.fn();
  const send = vi.fn();
  const handler = routeHandler(async (req, res) => res.send(req.message));

  await handler({ message: 'ok' }, { send }, next);

  expect(send).toHaveBeenCalledWith('ok');
  expect(next).not.toHaveBeenCalled();
});

test('preserves the four-argument signature of Express error handlers', () => {
  const handler = routeHandler((err, req, res, next) => next(err));
  expect(handler).toHaveLength(4);
});

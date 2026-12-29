# Middleware

In Ponaserv each action can have a list of middleware functions that will be executed before the action handler.

## Service middleware

To share middleware across every route in a service, add a `middleware` array to the service itself. Ponaserv runs these functions in order before the action's middleware, parameter validation and handler. This also works for actions defined as plain functions.

```js
module.exports = {
  name: 'hello',
  middleware: [
    (req, res, next) => {
      res.set('X-Service', 'hello');
      next();
    },
  ],
  routes: {
    'GET /': 'sayHello',
  },
  actions: {
    sayHello(req, res) {
      res.send('Hello World!');
    },
  },
};
```

## Action middleware

You can define middleware functions in the `middleware` property of your action.

```js
const express = require('express');

module.exports = {
  name: 'hello',
  routes: {
    'GET /': 'sayHello',
  },
  actions: {
    sayHello: {
      middleware: [express.json(), (req, res, next) => {
        // Do something
        next();
      }],
      handler(req, res, next) {
        res.send('Hello World 2!');
      },
    },
  },
};
```

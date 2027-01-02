import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { randomUUID } from 'node:crypto';
import { corsOptions } from './config/corsOptions.js';
import { trustedProxies } from './config/env.js';
import { dependencies } from './dependencies.js';
import { apiRoutes } from './routes/apiRoutes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp({ env = process.env, logRequests = true, providers } = {}) {
  const app = express();
  const proxies = trustedProxies(env);
  if (proxies.length) app.set('trust proxy', proxies);
  app.use(helmet());
  app.use((req, res, next) => {
    req.id = randomUUID();
    next();
  });
  if (logRequests) {
    app.use(morgan((tokens, req, res) =>
      [req.id, req.method, tokens.status(req, res), tokens['response-time'](req, res)].join(' ')));
  }
  app.use(cors(corsOptions(env)));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.get('/', (req, res) => res.json({ message: 'Welcome to Ace Community API', docs: '/api/health' }));
  const handlers = dependencies(env, providers);
  app.locals.mailWorker = handlers.mailWorker;
  app.use('/api/auth', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', apiRoutes(handlers));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

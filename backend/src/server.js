import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { readSettings } from './config/env.js';
import { logger } from './utils/logger.js';

export async function startServer(settings, {
  connect = connectDB, disconnect = disconnectDB, app = createApp(settings)
} = {}) {
  let server;
  try {
    await connect(settings.database);
    server = app.listen(settings.port);
    await once(server, 'listening');
    app.locals?.mailWorker?.start();
  } catch (error) {
    await disconnect();
    throw error;
  }
  logger.info('Server listening', { port: server.address().port });

  let closing;
  async function close() {
    try {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    } finally {
      await app.locals?.mailWorker?.stop();
      await disconnect();
    }
  }
  return { server, stop: () => closing ??= close() };
}

export function handleShutdown(runtime, signals = process) {
  async function shutdown(failed) {
    if (failed) signals.exitCode = 1;
    try {
      await runtime.stop();
    } catch {
      signals.exitCode = 1;
      logger.error('Server shutdown failed');
    }
  }
  signals.once('unhandledRejection', () => shutdown(true));
  signals.once('SIGTERM', () => shutdown(false));
  signals.once('SIGINT', () => shutdown(false));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  dotenv.config();
  try {
    handleShutdown(await startServer(readSettings()));
  } catch (error) {
    if (error.code === 'EADDRINUSE') {
      logger.error('Server port already in use', { port: error.port });
    } else {
      logger.error('Startup failed check configuration and database');
    }
    process.exitCode = 1;
  }
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { startServer, handleShutdown } from '../src/server.js';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/utils/logger.js';
import { errorHandler, publicError } from '../src/middleware/errorHandler.js';
import { getAllowedOrigins } from '../src/config/corsOptions.js';
import { authSettings, passwordRounds } from '../src/config/env.js';

const mailEnv = {
  BREVO_API_KEY: 'fixture', MAIL_FROM_NAME: 'ACE', MAIL_FROM_EMAIL: 'sender@example.test',
  ADMIN_PORTAL_URL: 'https://portal.example.test', OTP_SECRET: 'a'.repeat(64)
};

test('deployment safeguards reject weak configuration and use only explicitly trusted proxies', () => {
  const env = { NODE_ENV: 'production', JWT_SECRET: 'short', ADMIN_EMAIL: 'root@example.test' };
  assert.throws(() => authSettings(env), /JWT_SECRET/);
  assert.throws(() => passwordRounds({ ...env, BCRYPT_SALT_ROUNDS: '5' }), /BCRYPT_SALT_ROUNDS/);
  const appEnv = { ...mailEnv, ...env, NODE_ENV: 'test' };
  assert.equal(createApp({ env: appEnv }).get('trust proxy'), false);
  assert.throws(() => createApp({ env: { ...appEnv, TRUSTED_PROXY_IPS: 'true' } }), /TRUSTED_PROXY_IPS/);
  const app = createApp({ env: { ...appEnv, TRUSTED_PROXY_IPS: '192.0.2.1, ::1' } });
  const trusted = app.get('trust proxy fn');
  assert.equal(trusted('192.0.2.1'), true);
  assert.equal(trusted('192.0.2.2'), false);
  assert.equal(trusted('::1'), true);
});

test('startup, CORS, health, error response and idempotent shutdown', async t => {
  const env = { ...mailEnv, ADMIN_EMAIL: 'root@example.org', JWT_SECRET: 'testing', CLIENT_URL: 'https://one.test/', ALLOWED_ORIGINS: ' https://one.test///,https://two.test, ' };
  assert.equal(getAllowedOrigins(env).size, 2);
  assert.equal(getAllowedOrigins({}).size, 0);
  const calls = [];
  const runtime = await startServer({ port: 0 }, {
    app: createApp({ env, logRequests: false }),
    connect: () => calls.push('connect'),
    disconnect: () => calls.push('disconnect')
  });
  t.after(runtime.stop);
  const url = 'http://127.0.0.1:' + runtime.server.address().port + '/api/health';
  const health = await (await fetch(url)).json();
  assert.ok(health.uptime && Date.parse(health.timestamp));
  const origin = 'https://two.test';
  const options = await fetch(url, { method: 'OPTIONS', headers: { origin } });
  assert.equal(options.status, 200);
  assert.equal(options.headers.get('access-control-allow-origin'), origin);
  assert.equal((await fetch(url, { headers: { origin: 'https://other.test' } })).status, 403);
  const signals = new EventEmitter();
  handleShutdown(runtime, signals);
  signals.emit('SIGTERM');
  signals.emit('unhandledRejection');
  await runtime.stop();
  assert.equal(signals.exitCode, 1);
  assert.deepEqual(calls, ['connect', 'disconnect']);
});

test('startup failure never listens and releases connection', async () => {
  const calls = [];
  await assert.rejects(startServer({}, {
    app: { listen: () => calls.push('listen') },
    connect() { throw new Error('offline'); },
    disconnect: () => calls.push('disconnect')
  }), /offline/);
  assert.deepEqual(calls, ['disconnect']);
});

test('production events and errors omit private metadata', () => {
  const lines = [];
  const log = line => lines.push(line);
  const logger = createLogger({ info: log, warn: log, error: log }, { NODE_ENV: 'production' });
  logger.info('Server listening', { email: 'PRIVATE', port: 1000 });
  logger.success('Saved', { password: 'PRIVATE' });
  logger.warn('https://example.test/PRIVATE');
  logger.error(new Error('PRIVATE'));
  logger.debug('PRIVATE');
  assert.equal(lines.length, 4);
  assert.doesNotMatch(lines.join(''), /PRIVATE/);
  const error = new Error('PRIVATE');
  assert.equal(publicError(error).message, 'Internal Server Error');
  assert.equal(publicError({ code: 11000, keyValue: { name: 'PRIVATE' } }).status, 409);
  assert.equal(publicError({ name: 'ValidationError', errors: { first: {}, next: {} } }).message, 'Invalid first, Invalid next');
  errorHandler(error, {}, { headersSent: true }, forwarded => assert.equal(forwarded, error));
});

test('injected repository errors reach the HTTP boundary once without leaking data', async t => {
  const env = { ...mailEnv, ADMIN_EMAIL: 'root@example.org', JWT_SECRET: 'fixture' };
  const app = createApp({ env, logRequests: false, providers: {
    admins: { async findForLogin() { throw new Error('PRIVATE'); } },
    credentials: { takeAttempt: async () => true }
  } });
  const runtime = await startServer({ port: 0 }, { app, connect() {}, disconnect() {} });
  t.after(runtime.stop);
  const url = 'http://127.0.0.1:' + runtime.server.address().port + '/api/auth/login';
  const post = body => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  const response = await post(JSON.stringify({ email: 'root@example.org', password: 'fixture' }));
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { success: false, message: 'Internal Server Error' });
  assert.equal((await post('{')).status, 400);
});

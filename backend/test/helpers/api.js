import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { Admin } from '../../src/models/Admin.js';

export async function localDatabase(t, beforeDrop = async () => {}) {
  const name = 'ace_suite_' + randomUUID().replaceAll('-', '');
  await mongoose.connect('mongodb://127.0.0.1:27017/' + name, { serverSelectionTimeoutMS: 3000 });
  const database = mongoose.connection.db;
  t.after(async () => {
    try {
      assert.equal(database.databaseName, name);
      await beforeDrop();
      await database.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
}

export async function api(t, providers, settings = {}) {
  const credentials = { email: randomUUID() + '@example.test', password: randomUUID() };
  const env = {
    BREVO_API_KEY: 'fixture',
    MAIL_FROM_NAME: 'ACE',
    MAIL_FROM_EMAIL: 'sender@example.test',
    ADMIN_PORTAL_URL: 'https://portal.example.test',
    OTP_SECRET: randomBytes(32).toString('hex'),
    ...settings,
    ADMIN_EMAIL: credentials.email,
    JWT_SECRET: randomUUID()
  };
  const { createApp } = await import('../../src/app.js');
  const messages = [];
  const mailProvider = {
    async sendEmail(message) {
      messages.push(message);
      return { status: 'accepted', messageId: randomUUID() };
    }
  };
  const app = createApp({ env, logRequests: false, providers: { mailProvider, ...providers } });
  const worker = app.locals.mailWorker;
  const deliver = async () => {
    const count = messages.length;
    assert.ok(await worker.runOnce());
    assert.equal(messages.length, count + 1);
    return messages.at(-1).textContent.match(/(?:Temporary password|Verification code): (\S+)/)?.[1];
  };
  let server;
  await localDatabase(t, () => server?.listening && new Promise(resolve => server.close(resolve)));
  await Admin.create({ ...credentials, isSuperAdmin: true });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;

  async function request(method, path, status, body, token) {
    const response = await fetch(origin + path, {
      method, body: body instanceof FormData ? body : JSON.stringify(body),
      headers: {
        ...(!(body instanceof FormData) && { 'content-type': 'application/json' }),
        ...(token && { authorization: 'Bearer ' + token })
      }
    });
    const result = await response.json();
    assert.equal(response.status, status, method + ' ' + path + ' ' + result.message);
    if (status >= 400) assert.equal(result.success, false);
    return result;
  }

  const root = await request('POST', '/api/auth/login', 200, credentials);
  const asRoot = (method, path, status, body) => request(method, '/api/' + path, status, body, root.token);
  return { request, asRoot, root, credentials, worker, messages, deliver, origin };
}

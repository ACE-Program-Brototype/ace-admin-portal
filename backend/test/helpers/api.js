import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { Admin } from '../../src/models/Admin.js';

export async function localDatabase(t) {
  const name = 'ace_suite_' + randomUUID().replaceAll('-', '');
  await mongoose.connect('mongodb://127.0.0.1:27017/' + name, { serverSelectionTimeoutMS: 3000 });
  const database = mongoose.connection.db;
  t.after(async () => {
    try {
      assert.equal(database.databaseName, name);
      await database.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
}

export async function api(t, providers) {
  const credentials = { email: randomUUID() + '@example.test', password: randomUUID() };
  process.env.ADMIN_EMAIL = credentials.email;
  process.env.JWT_SECRET = randomUUID();
  process.env.BCRYPT_SALT_ROUNDS = '4';
  const { createApp } = await import('../../src/app.js');
  const app = createApp({ logRequests: false, providers });
  await localDatabase(t);
  await Admin.create({ ...credentials, isSuperAdmin: true });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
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
  return { request, asRoot, root, credentials };
}

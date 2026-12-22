import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api } from './helpers/api.js';

test('public endpoints, authentication, management and access control', async t => {
  const { request, asRoot, root, credentials } = await api(t);
  assert.deepEqual(await request('GET', '/', 200), {
    message: 'Welcome to Ace Community API', docs: '/api/health'
  });
  assert.equal((await request('GET', '/api/health', 200)).status, 'ok');
  await request('GET', '/api/unknown', 404);
  await request('GET', '/api/auth/me', 401);
  await request('GET', '/api/auth/me', 401, undefined, 'invalid');
  await request('POST', '/api/auth/login', 400, {});
  await request('POST', '/api/auth/login', 401, { ...credentials, password: 'wrong' });
  assert.deepEqual((await asRoot('GET', 'auth/me', 200)).data, root.data);
  assert.equal(root.data.isSuperAdmin, true);
  assert.equal(root.data.password, undefined);
  const profile = { name: 'Test Admin', email: 'standard@example.org', phone: '123', role: 'Lead', password: 'Example!3' };
  for (const password of ['', 'A2!tiny', 'Test word!2', 'PASSWORD!2', 'password!2', 'Password!', 'Password2']) {
    await asRoot('POST', 'admins', 400, { ...profile, password });
  }
  const { data } = await asRoot('POST', 'admins', 201, profile);
  assert.equal(data.id, data._id);
  assert.equal(data.password, undefined);
  await asRoot('POST', 'admins', 409, profile);
  const list = await asRoot('GET', 'admins?status=active&sort=name', 200);
  assert.equal(list.total, 1);
  assert.equal(list.data[0].email, profile.email);
  assert.equal(list.data[0].password, undefined);
  const login = await request('POST', '/api/auth/login', 200, profile);
  await request('GET', '/api/admins', 403, undefined, login.token);
  const self = 'admins/' + root.data.id;
  await asRoot('PATCH', self + '/toggle-block', 400, {});
  await asRoot('PUT', self, 400, { isBlocked: true });
  await asRoot('DELETE', self, 400);
  const path = 'admins/' + data.id;
  const details = await asRoot('GET', path, 200);
  assert.equal(details.data.phone, '123');
  assert.equal(details.data.password, undefined);
  const updated = { password: 'Updated!42', phone: '', name: 'Changed' };
  const edit = await asRoot('PUT', path, 200, updated);
  assert.equal(edit.data.phone, '');
  assert.equal(edit.data.name, 'Changed');
  await request('POST', '/api/auth/login', 401, profile);
  await request('POST', '/api/auth/login', 200, { ...profile, ...updated });
  const blocked = await asRoot('PATCH', path + '/toggle-block', 200, {});
  assert.equal(blocked.data.isBlocked, true);
  await request('POST', '/api/auth/login', 403, { ...profile, ...updated });
  await request('GET', '/api/auth/me', 403, undefined, login.token);
  await asRoot('PATCH', path + '/toggle-block', 200, { isBlocked: false });
  await asRoot('DELETE', path, 200);
  await asRoot('GET', path, 404);
  await request('GET', '/api/auth/me', 401, undefined, login.token);
});

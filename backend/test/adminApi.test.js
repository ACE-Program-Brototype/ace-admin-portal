import { Admin } from '../src/models/Admin.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api } from './helpers/api.js';

test('public endpoints, authentication, management and access control', async t => {
  const { request, asRoot, root, credentials, deliver } = await api(t);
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
  const profile = { name: 'Test Admin', email: 'standard@example.org', phone: '123', role: 'Lead' };
  for (const password of ['', 'A2!tiny', 'Test word!2', 'PASSWORD!2', 'password!2', 'Password!', 'Password2']) {
    await asRoot('POST', 'admins', 400, { ...profile, password });
  }
  const { data } = await asRoot('POST', 'admins', 201, profile);
  assert.equal(data.id, data._id);
  assert.equal(data.password, undefined);
  await asRoot('POST', 'admins', 409, profile);
  assert.equal((await asRoot('GET', 'admins?status=active', 200)).total, 0);
  const list = await asRoot('GET', 'admins?status=pending&sort=name', 200);
  assert.equal(list.total, 1);
  assert.equal(list.data[0].email, profile.email);
  assert.equal(list.data[0].password, undefined);
  const password = await deliver();
  const setup = await request('POST', '/api/auth/login', 200, { ...profile, password });
  assert.equal(setup.nextStep, 'SET_PASSWORD');
  assert.equal(setup.token, undefined);
  await request('POST', '/api/auth/password/setup', 200, { grant: setup.grant, newPassword: 'Example!3' });
  assert.equal((await asRoot('GET', 'admins?status=active', 200)).total, 1);
  const login = await request('POST', '/api/auth/login', 200, { ...profile, password: 'Example!3' });
  await request('GET', '/api/admins', 403, undefined, login.token);
  const self = 'admins/' + root.data.id;
  await asRoot('PATCH', self + '/toggle-block', 400, {});
  await asRoot('PUT', self, 400, { isBlocked: true });
  await asRoot('DELETE', self, 400);
  const path = 'admins/' + data.id;
  const details = await asRoot('GET', path, 200);
  assert.equal(details.data.phone, '123');
  assert.equal(details.data.password, undefined);
  await asRoot('GET', 'admins/invalid', 400);
  await asRoot('PUT', path, 400, { email: credentials.email });
  const readHash = async () => (await Admin.findById(data.id).select('+password')).password;
  const previous = await readHash();
  await asRoot('PUT', path, 200, { role: 'Peer' });
  assert.equal(await readHash(), previous);
  await asRoot('PUT', path, 200, { email: profile.email });
  await asRoot('PUT', path, 400, { password: 'Updated!42' });
  const updated = { phone: '', name: 'Changed' };
  const edit = await asRoot('PUT', path, 200, updated);
  assert.equal(edit.data.phone, '');
  assert.equal(edit.data.name, 'Changed');
  await request('POST', '/api/auth/login', 200, { ...profile, password: 'Example!3' });
  const blocked = await asRoot('PATCH', path + '/toggle-block', 200, {});
  assert.equal(blocked.data.isBlocked, true);
  const filtered = await asRoot('GET', 'admins?status=blocked&search=Peer&sort=unknown', 200);
  assert.equal(filtered.total, 1);
  assert.equal(filtered.data[0].password, undefined);
  await request('POST', '/api/auth/login', 403, { ...profile, password: 'Example!3' });
  await request('GET', '/api/auth/me', 403, undefined, login.token);
  await asRoot('PATCH', path + '/toggle-block', 200, { isBlocked: false });
  await request('GET', '/api/auth/me', 401, undefined, login.token);
  await asRoot('DELETE', path, 200);
  await asRoot('GET', path, 404);
  await request('GET', '/api/auth/me', 401, undefined, login.token);
});

test('a second privileged actor cannot remove or toggle the root', async t => {
  const { request, root } = await api(t);
  const user = { name: 'Other', email: 'other@example.test', isSuperAdmin: true, password: 'Example!23' };
  await Admin.create(user);
  const { token } = await request('POST', '/api/auth/login', 200, user);
  const path = '/api/admins/' + root.data.id;
  await request('DELETE', path, 400, undefined, token);
  await request('PUT', path, 400, { isBlocked: true }, token);
  await request('PATCH', path + '/toggle-block', 400, {}, token);
});

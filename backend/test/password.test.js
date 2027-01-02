import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Admin } from '../src/models/Admin.js';
import { api } from './helpers/api.js';

const prefix = '/api/auth/password/';
const profile = { name: 'Demo', email: 'demo@example.test' };
const newPassword = 'NewPassword!72';

test('malformed password and admin requests are client errors and do not queue mail', async t => {
  const { asRoot, request, worker } = await api(t);
  for (const route of ['forgot/request', 'forgot/verify', 'forgot/complete', 'setup']) {
    await request('POST', prefix + route, 400);
  }
  await asRoot('POST', 'auth/password/change/request', 400);
  await asRoot('POST', 'admins', 400, { ...profile, name: [] });
  await asRoot('POST', 'admins', 400, { ...profile, email: {} });
  await asRoot('POST', 'admins', 400, { ...profile, phone: 12 });
  assert.equal(await worker.runOnce(), false);
});

test('login throttling normalizes email and expires after the window', async t => {
  let time = Date.now();
  const { request } = await api(t, { now: () => time });
  const login = (email, status) => request('POST', '/api/auth/login', status, { email, password: 'invalid' });
  for (let i = 0; i < 15; i++) await login(profile.email, 401);
  await login(' ' + profile.email.toUpperCase() + ' ', 429);
  await login('other@example.test', 401);
  time += 15 * 60000;
  await login(profile.email, 401);
});

test('pending accounts require an invitation, single-use setup, private projections and a fresh login', async t => {
  let time = Date.now();
  const { request, asRoot, deliver, messages } = await api(t, { now: () => time });
  const { data } = await asRoot('POST', 'admins', 201, profile);
  const path = 'admins/' + data.id;
  const send = path + '/resend-invite';
  assert.equal(data.accountStatus, 'pending');
  const old = await deliver();
  assert.ok(old);
  const details = await asRoot('GET', path, 200);
  assert.equal(details.data.invitationStatus, 'accepted');
  assert.equal(details.data.security, undefined);
  assert.ok(!JSON.stringify(await Admin.collection.findOne({ email: profile.email })).includes(old));
  await asRoot('POST', send, 429);
  time += 61000;
  await asRoot('POST', send, 202);
  const password = await deliver();
  await request('POST', '/api/auth/login', 401, { ...profile, password: old });
  const login = () => request('POST', '/api/auth/login', 200, { ...profile, password });
  const { grant, token } = await login();
  assert.equal(token, undefined);
  await request('GET', '/api/auth/me', 401, undefined, grant);
  await request('POST', '/api/auth/login', 401, { ...profile, password });
  await request('POST', prefix + 'forgot/complete', 400, { grant, newPassword });
  await request('POST', prefix + 'setup', 400, { grant, newPassword: password });
  await request('POST', prefix + 'setup', 200, { grant, newPassword });
  await request('POST', prefix + 'setup', 400, { grant, newPassword });
  await request('POST', '/api/auth/login', 200, { ...profile, password: newPassword });
  await asRoot('POST', send, 400);
  await deliver();
  assert.ok(!messages.at(-1).textContent.includes(newPassword));
});

test('forgot password hides account eligibility, rejects wrong codes and revokes all prior sessions', async t => {
  const { request, credentials, root, deliver, worker, origin } = await api(t);
  const { email } = credentials;
  const post = (path, status, body) => request('POST', prefix + 'forgot/' + path, status, body);
  const unknown = await post('request', 202, profile);
  assert.equal(await worker.runOnce(), false);
  const queued = await post('request', 202, { email });
  assert.deepEqual(queued, unknown);
  const code = await deliver();
  assert.match(code, /^\d{6}$/);
  await post('request', 202, { email });
  assert.equal(await worker.runOnce(), false);
  await post('verify', 400, { email, code: 'bad' });
  const { grant } = await post('verify', 200, { email, code });
  await post('verify', 400, { email, code });
  await post('complete', 400, { grant, newPassword: 'weak' });
  const results = await Promise.all([1, 2].map(() => fetch(origin + prefix + 'forgot/complete', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ grant, newPassword })
  })));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 400]);
  await request('GET', '/api/auth/me', 401, undefined, root.token);
  await request('POST', '/api/auth/login', 401, credentials);
  await request('POST', '/api/auth/login', 200, { email, password: newPassword });
});

test('change requires current password, registered address and a purpose-specific proof', async t => {
  const { request, asRoot, root, credentials, messages, deliver } = await api(t);
  const change = 'auth/password/change/';
  await request('POST', '/api/' + change + 'request', 401, {});
  await asRoot('POST', change + 'request', 400, { currentPassword: 'bad' });
  await asRoot('POST', change + 'request', 202, { currentPassword: credentials.password, email: profile.email });
  const code = await deliver();
  assert.equal(messages[0].email, credentials.email);
  await request('POST', prefix + 'forgot/verify', 400, { email: credentials.email, code });
  const { grant } = await asRoot('POST', change + 'verify', 200, { code });
  await asRoot('POST', change + 'complete', 400, { grant, newPassword: credentials.password });
  await asRoot('POST', change + 'complete', 200, { grant, newPassword });
  await request('GET', '/api/auth/me', 401, undefined, root.token);
});

test('code limits, grant expiry, queued cancellation and invitation expiry', async t => {
  let time = Date.now();
  const { request, asRoot, credentials, deliver, worker } = await api(t, { now: () => time });
  const { email } = credentials;
  const post = (path, status, body) => request('POST', prefix + 'forgot/' + path, status, body);
  await post('request', 202, { email });
  const old = await deliver();
  for (let i = 0; i < 5; i++) await post('verify', 400, { email, code: 'bad' });
  await post('verify', 400, { email, code: old });
  time += 61000;
  await post('request', 202, { email });
  const expired = await deliver();
  time += 600001;
  await post('verify', 400, { email, code: expired });
  await post('request', 202, { email });
  const { grant } = await post('verify', 200, { email, code: await deliver() });
  time += 300001;
  await post('complete', 400, { grant, newPassword });
  const { data } = await asRoot('POST', 'admins', 201, profile);
  const password = await deliver();
  time += 86400001;
  await request('POST', '/api/auth/login', 401, { ...profile, password });
  await asRoot('POST', 'admins/' + data.id + '/resend-invite', 202);
  await asRoot('PATCH', 'admins/' + data.id + '/toggle-block', 200, {});
  assert.equal(await worker.runOnce(), false);
});

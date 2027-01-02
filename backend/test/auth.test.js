import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authSettings } from '../src/config/env.js';
import { tokenProvider } from '../src/providers/tokenProvider.js';
import { createAuthService } from '../src/services/authService.js';
import { adminAccess } from '../src/policies/adminAccess.js';

test('explicit settings, role variants, token claims and missing profile', async () => {
  assert.throws(() => authSettings({}), /JWT_SECRET/);
  assert.throws(() => authSettings({ JWT_SECRET: 'fixture' }), /ADMIN_EMAIL/);
  const settings = authSettings({ JWT_SECRET: 'fixture', ADMIN_EMAIL: ' Root@example.org ' });
  const access = adminAccess(settings.root);
  const account = { email: 'user@example.org', role: 'Admin', _id: '1' };
  assert.equal(access.isSuperAdmin(account), false);
  assert.equal(access.isSuperAdmin({ ...account, email: 'ROOT@example.org' }), true);
  assert.equal(access.isSuperAdmin({ ...account, isSuperAdmin: true }), true);
  assert.equal(access.isSuperAdmin({ ...account, role: 'superadmin' }), true);
  const tokens = tokenProvider(settings);
  const auth = createAuthService({
    findForLogin: () => ({ account, matchesPassword: () => true }), findById: () => null
  }, tokens, access, {
    checkLoginLimit: email => assert.equal(email, account.email)
  });
  const { token, data } = await auth.login({ email: account.email, password: 'fixture' });
  const claims = tokens.verify(token);
  assert.equal(claims.id, data.id);
  assert.equal(claims.isSuperAdmin, data.isSuperAdmin);
  assert.equal(claims.exp - claims.iat, 7 * 86400);
  await assert.rejects(auth.getProfile('1'), { status: 404 });
});

test('session lookup failure is distinct from invalid credentials', async () => {
  const tokens = tokenProvider({ secret: 'fixture', expiresIn: '1h' });
  const auth = createAuthService({ findSession: async () => { throw new Error('offline'); } }, tokens);
  await assert.rejects(auth.authenticate('invalid'), { status: 401 });
  await assert.rejects(auth.authenticate(tokens.sign({ id: '1' })), /offline/);
});

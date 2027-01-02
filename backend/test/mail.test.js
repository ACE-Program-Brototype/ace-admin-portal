import { checkMail } from '../src/scripts/checkMail.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mailSettings } from '../src/config/mail.js';
import { createBrevoProvider } from '../src/providers/brevoProvider.js';
import { renderAdminMail } from '../src/templates/adminMail.js';
import { api } from './helpers/api.js';

const env = {
  MAIL_MODE: 'sandbox', BREVO_API_KEY: 'fixture', MAIL_FROM_NAME: 'Team',
  MAIL_FROM_EMAIL: 'sender@example.test', MAIL_REPLY_TO: 'support@example.test',
  ADMIN_PORTAL_URL: 'https://portal.example.test', OTP_SECRET: randomBytes(32).toString('hex')
};
const account = { name: '<Example>', email: 'recipient@example.test' };

test('restricted live mode refuses undeliverable invites before saving and keeps recovery private', async t => {
  const { asRoot, credentials, request, worker, messages, deliver } = await api(t, {}, {
    ...env, MAIL_MODE: 'live', MAIL_ALLOWED_RECIPIENTS: account.email
  });
  const other = { name: 'Other', email: 'other@example.test' };
  await asRoot('POST', 'admins', 400, other);
  assert.equal((await asRoot('GET', 'admins', 200)).total, 0);
  await asRoot('POST', 'auth/password/change/request', 400, { currentPassword: credentials.password });
  const forgot = email => request('POST', '/api/auth/password/forgot/request', 202, { email });
  assert.deepEqual(await forgot(credentials.email), await forgot(other.email));
  assert.equal(await worker.runOnce(), false);
  await asRoot('POST', 'admins', 201, { ...account, email: account.email.toUpperCase() });
  assert.ok(await deliver());
  assert.equal(messages.length, 1);
  assert.equal(messages[0].email, account.email);
});

test('sandbox sets the Brevo message header, live is the default and honors its allowlist', async () => {
  const settings = mailSettings(env);
  const mail = renderAdminMail(settings, account, 'invite', 'test-value');
  assert.match(mail.htmlContent, /&lt;Example&gt;/);
  assert.doesNotMatch(mail.subject, /test-value/);
  assert.match(mail.textContent, /portal.example.test\/login/);
  const calls = [];
  const fake = async (url, options) => {
    calls.push({ url, headers: options.headers, body: JSON.parse(options.body) });
    return Response.json({ messageId: 'abc' }, { status: 201 });
  };
  assert.throws(() => mailSettings({}), /OTP_SECRET/);
  assert.throws(() => mailSettings({ ...env, MAIL_MODE: 'mock' }), /Invalid MAIL_MODE/);
  const { MAIL_MODE: _mode, ...defaultModeEnv } = env;
  assert.equal(mailSettings(defaultModeEnv).mode, 'live');
  const result = await createBrevoProvider(settings, fake).sendEmail(mail);
  assert.equal(result.status, 'simulated');
  assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(calls[0].headers['api-key'], 'fixture');
  assert.deepEqual(calls[0].body.headers, { 'X-Sib-Sandbox': 'drop' });
  assert.equal(calls[0].body.replyTo.email, env.MAIL_REPLY_TO);
  assert.equal(calls[0].body.sender.email, env.MAIL_FROM_EMAIL);
  assert.deepEqual(calls[0].body.to, [{ email: account.email }]);
  const live = mailSettings({ ...env, MAIL_MODE: 'live', MAIL_ALLOWED_RECIPIENTS: account.email });
  const provider = createBrevoProvider(live, fake);
  assert.equal((await provider.sendEmail({ ...mail, email: 'other@example.test' })).status, 'failed');
  assert.equal((await provider.sendEmail(mail)).status, 'accepted');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body.headers, undefined);
  assert.equal(mailSettings({ ...env, MAIL_MODE: 'live' }).allowed, null);
  assert.equal(mailSettings({ ...env, MAIL_MODE: 'live', MAIL_ALLOWED_RECIPIENTS: '  ' }).allowed, null);
  assert.throws(() => mailSettings({ ...env, MAIL_MODE: 'live', MAIL_ALLOWED_RECIPIENTS: 'invalid' }), /Invalid mail address/);
  const { ADMIN_PORTAL_URL: _portal, ...withoutPortal } = env;
  assert.equal(mailSettings({ ...withoutPortal, CLIENT_URL: 'https://portal.example.test/' }).loginUrl, 'https://portal.example.test/login');
  assert.throws(() => mailSettings({ ...withoutPortal, CLIENT_URL: 'https://one.test,https://two.test' }), /ADMIN_PORTAL_URL/);
  const localMail = renderAdminMail(mailSettings({ ...env, ADMIN_PORTAL_URL: 'http://localhost:5173' }), account, 'invite', 'test-value');
  assert.match(localMail.htmlContent, /href="http:\/\/localhost:5173\/login">Open ACE Admin Portal</);
  assert.throws(() => mailSettings({ ...env, NODE_ENV: 'production', MAIL_MODE: 'live', ADMIN_PORTAL_URL: 'http://localhost:5173' }), /ADMIN_PORTAL_URL/);
  assert.throws(() => mailSettings({ ...env, BREVO_API_KEY: '' }), /API_KEY/);
  assert.throws(() => mailSettings({ ...env, JWT_SECRET: env.OTP_SECRET }), /OTP_SECRET/);
  assert.equal(mailSettings(env).rateLimitWindowMinutes, 15);
  assert.equal(mailSettings({ ...env, RATE_LIMIT_WINDOW_MINUTES: '30' }).rateLimitWindowMinutes, 30);
  assert.throws(() => mailSettings({ ...env, RATE_LIMIT_WINDOW_MINUTES: '0' }), /RATE_LIMIT_WINDOW_MINUTES/);
});

test('provider never returns raw response or exception details', async () => {
  const settings = mailSettings(env);
  const mail = renderAdminMail(settings, account, 'change', '000001');
  assert.match(mail.textContent, /000001/);
  for (const [status, expected] of [[401, 'failed'], [429, 'retry'], [503, 'unknown']]) {
    const service = createBrevoProvider(settings, async () => new Response('private', { status }));
    const result = await service.sendEmail(mail);
    assert.equal(result.status, expected);
    assert.ok(!JSON.stringify(result).includes('private'));
  }
  const service = createBrevoProvider(settings, async () => { throw new Error('timeout'); });
  assert.deepEqual(await service.sendEmail(mail), { status: 'unknown' });
});

test('sandbox diagnostic on a live deployment only sends a drop request and redacts IP rejection details', async () => {
  const live = {
    ...env, MAIL_MODE: 'live', NODE_ENV: 'production', MAIL_ALLOWED_RECIPIENTS: account.email
  };
  let payload;
  const blocked = async (url, options) => {
    payload = JSON.parse(options.body);
    return Response.json({ message: 'Unrecognised IP address PRIVATE' }, { status: 401 });
  };
  await assert.rejects(checkMail(live, ['--sandbox'], blocked), error => {
    assert.match(error.message, /Authorized IPs/);
    assert.doesNotMatch(error.message, /PRIVATE/);
    return true;
  });
  assert.equal(payload.headers['X-Sib-Sandbox'], 'drop');
  assert.deepEqual(payload.to, [{ email: 'test@example.org' }]);
  assert.equal(live.MAIL_MODE, 'live');
  await assert.rejects(checkMail(live, ['--sandbox', '--send'], blocked), /exactly one/);
  await assert.rejects(checkMail({}, ['--sandbox'], blocked), /OTP_SECRET/);
});

test('concurrent workers claim once, back off on rejection and never replay an ambiguous result', async t => {
  let time = Date.now();
  let calls = 0;
  const mailProvider = { async sendEmail() {
    return { status: ++calls === 1 ? 'retry' : 'unknown' };
  } };
  const { asRoot, worker } = await api(t, { mailProvider, now: () => time });
  const { data } = await asRoot('POST', 'admins', 201, account);
  await Promise.all([worker.runOnce(), worker.runOnce()]);
  assert.equal(calls, 1);
  assert.equal(await worker.runOnce(), false);
  time += 5000;
  await worker.runOnce();
  time += 300000;
  assert.equal(await worker.runOnce(), false);
  assert.equal(calls, 2);
  assert.equal((await asRoot('GET', 'admins/' + data.id, 200)).data.invitationStatus, 'unknown');
});

test('diagnostic sends live only with explicit opt-in and one named test recipient', async () => {
  const live = { ...env, MAIL_MODE: 'live', MAIL_ALLOWED_RECIPIENTS: account.email };
  let calls = 0;
  const fake = async (url, options) => {
    calls++;
    const payload = JSON.parse(options.body);
    if (calls === 1) assert.equal(payload.headers['X-Sib-Sandbox'], 'drop');
    else assert.equal(payload.to[0].email, account.email);
    return Response.json({ messageId: 'abc' }, { status: 201 });
  };
  await assert.rejects(checkMail(live, [], fake), /--send/);
  await assert.rejects(checkMail({ ...live, MAIL_ALLOWED_RECIPIENTS: '*' }, ['--send'], fake), /exactly one/);
  await assert.rejects(checkMail(env, ['--send'], fake), /only in live/);
  await assert.rejects(checkMail({}, [], fake), /OTP_SECRET/);
  await assert.rejects(checkMail({ ...env, MAIL_MODE: 'mock' }, [], fake), /Invalid MAIL_MODE/);
  assert.equal(calls, 0);
  assert.match(await checkMail(env, [], fake), /sandbox/);
  assert.match(await checkMail(live, ['--send'], fake), /accepted/);
  assert.equal(calls, 2);
});

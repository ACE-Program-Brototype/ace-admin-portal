import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api } from './helpers/api.js';
import { ContactSubmission } from '../src/models/ContactSubmission.js';

const general = { name: 'Example Person', email: 'test@example.org', phone: '1234567890', isBrototypeStudent: false };

test('public intake, both route aliases, filtered totals and audited lifecycle', async t => {
  const { request, asRoot, root } = await api(t);
  for (const invalid of [{}, { ...general, email: 'bad' }, { ...general, phone: 'abcd' }, { ...general, isBrototypeStudent: true }]) {
    const result = await request('POST', '/api/contact', 400, invalid);
    assert.ok(result.errors);
  }
  await request('GET', '/api/contact', 401);
  const { data } = await request('POST', '/api/contact', 201, general);
  assert.equal(data.domain, undefined);
  for (const change of [{ email: 'other@example.org' }, { phone: '2222222222' }]) {
    assert.equal((await request('POST', '/api/contact-form', 200, { ...general, ...change })).duplicate, true);
  }
  const form = new FormData();
  const student = { name: 'Other Student', email: 'other@example.org', phone: '2222222222',
    isBrototypeStudent: 'yes', batchNumber: 'ABC123', domain: 'mern' };
  for (const [key, value] of Object.entries(student)) form.set(key, value);
  const created = await request('POST', '/api/contact-form', 201, form);
  assert.equal(created.data.domain, 'MERN');
  const list = await asRoot('GET', 'contact-form?limit=1', 200);
  assert.equal(list.count, 1);
  assert.equal(list.total, 2);
  assert.equal(list.stats.byStatus.ENQUIRED, 2);
  assert.equal(list.stats.brototype, 1);
  assert.equal(list.stats.general, 1);
  for (const [filter, category] of [['search=ABC123', 'yes'], ['isBrototypeStudent=brototype', 'yes'], ['isBrototypeStudent=no', 'no']]) {
    const page = await asRoot('GET', 'contact?' + filter, 200);
    assert.equal(page.count, 1);
    assert.equal(page.stats.total, 1);
    assert.equal(page.data[0].isBrototypeStudent, category);
  }

  const combined = 'contact?status=pending&domain=MERN&lifecycleStatus=enquired&isBrototypeStudent=yes';
  const filtered = await asRoot('GET', combined, 200);
  assert.equal(filtered.total, 1);
  assert.equal(filtered.stats.byStatus.ENQUIRED, 1);
  assert.deepEqual(filtered.data[0], (await asRoot('GET', 'contact/' + created.data.id, 200)).data);
  await asRoot('GET', 'contact/invalid', 400);
  await asRoot('GET', 'contact/000000000000000000000000', 404);

  const path = 'contact/' + data.id;
  const update = (status, fields = {}, code = 200) => asRoot('PATCH', path + '/status', code, { status, ...fields });
  assert.equal((await asRoot('GET', path, 200)).data.status, 'ENQUIRED');
  await update('SCHEDULED', {}, 400);
  await update('CONNECTED');
  await update('CONNECTED', {}, 400);
  await update('PREPARATION');
  await update('SCHEDULED', {}, 400);
  const scheduledAt = '2026-12-15T10:00:00.000Z';
  const meetLink = 'https://example.test/meeting';
  await update('SCHEDULED', { scheduledAt, meetLink });
  await update('SELECTED', {}, 400);
  await update('SELECTED', { feedback: ' Ready ' });
  await update('ONBOARDED');
  const alias = 'contact-form/' + data.id;
  const final = (await asRoot('GET', alias, 200)).data;
  assert.equal(final.feedback, 'Ready');
  assert.equal(final.statusHistory.length, 6);
  assert.equal(final.statusHistory[3].meetLink, meetLink);
  assert.equal(final.statusHistory[3].scheduledAt, scheduledAt);
  assert.equal(final.statusHistory[4].feedback, 'Ready');
  assert.equal(final.statusHistory[5].changedBy, root.data.id);
  const reopened = await asRoot('PATCH', alias + '/status?override=true', 200, { status: 'CONNECTED' });
  assert.equal(reopened.data.feedback, '');
});

test('IST calendar boundaries on the database query', async t => {
  const { asRoot } = await api(t);
  const times = ['2026-11-30T18:29:59.999Z', '2026-11-30T18:30:00Z', '2026-12-31T18:29:59.999Z', '2026-12-31T18:30:00Z'];
  await ContactSubmission.collection.insertMany(times.map(time => ({ createdAt: new Date(time) })));
  const result = await asRoot('GET', 'contact?startDate=2026-12-01&endDate=2026-12-31&sort=createdAt', 200);
  assert.deepEqual(result.data.map(row => Date.parse(row.createdAt)), times.slice(1, 3).map(Date.parse));
  await asRoot('GET', 'contact?startDate=2026-02-30', 400);
});

test('legacy history appears on read and is materialized once on edit', async t => {
  const { asRoot } = await api(t);
  const { insertedId } = await ContactSubmission.collection.insertOne({
    ...general, isBrototypeStudent: 'no', statusHistory: [], createdAt: new Date()
  });
  const path = 'contact/' + insertedId;
  assert.equal((await asRoot('GET', path, 200)).data.statusHistory.length, 1);
  assert.equal((await ContactSubmission.findById(insertedId)).statusHistory.length, 0);
  await asRoot('PATCH', path + '/status', 200, { status: 'connected' });
  const result = await asRoot('PATCH', path + '/status', 200, { status: 'CONNECTED', notes: 'Reviewed' });
  assert.equal(result.data.statusHistory.length, 3);
  assert.match(result.data.statusHistory[0].changedByName, /Candidate/);
});

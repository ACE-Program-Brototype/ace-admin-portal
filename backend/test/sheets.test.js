import { test } from 'node:test';
import assert from 'node:assert/strict';
import { googleSheetsClient, buildSheetForm } from '../src/providers/googleSheetsClient.js';
import { createSheetSyncService } from '../src/services/sheetSyncService.js';
import { contactRepository } from '../src/repositories/contactRepository.js';
import { localDatabase } from './helpers/api.js';

const env = { GOOGLE_SHEET_WEB_APP_URL: 'https://example.org/append', GOOGLE_SHEET_CSV_URL: 'https://example.org/input' };
const contact = { name: 'Example', email: 'example@example.org', phone: '1234567890',
  isBrototypeStudent: 'no', batchNumber: 'A123', domain: 'MERN' };

test('sheet form keys and independent CSV fallback', async () => {
  const base = ['name', 'email', 'phone', 'isBrototypeStudent'];
  assert.deepEqual([...buildSheetForm(contact).keys()], base);
  assert.deepEqual([...buildSheetForm({ ...contact, isBrototypeStudent: 'yes', message: 'ok' }).keys()],
    [...base, 'batchNumber', 'domain', 'message']);
  const offline = googleSheetsClient(env, async () => { throw new Error('offline'); });
  assert.equal(await offline.fetchCsv(() => 'cached'), 'cached');
  await assert.rejects(offline.fetchCsv(async () => { throw new Error('missing'); }), /missing/);
  await assert.rejects(offline.appendSubmission(contact), /offline/);
  await assert.rejects(googleSheetsClient({}).appendSubmission(contact));
});

test('one attempt per append with bounded failures and no resend on bookkeeping failure', async t => {
  await localDatabase(t);
  const row = await contactRepository.createSubmission(contact);
  let count = 0;
  const client = googleSheetsClient(env, async (url, options) => {
    count++;
    assert.equal(options.method, 'POST');
    assert.equal(url, env.GOOGLE_SHEET_WEB_APP_URL);
    return new Response('response', { status: count === 1 ? 503 : 200 });
  });
  const service = createSheetSyncService(contactRepository, client);
  assert.equal((await service.syncToGoogleSheets(row)).success, false);
  const failed = await contactRepository.findById(row._id);
  assert.equal(failed.sheetSyncAttempts, 1);
  assert.equal(failed.sheetSyncError, 'Sheet append failed');
  assert.deepEqual(await service.syncToGoogleSheets(row), { success: true, response: 'response' });
  const saved = await contactRepository.findById(row._id);
  assert.equal(saved.sheetSyncAttempts, 2);
  assert.equal(saved.sheetSyncError, null);
  assert.equal(saved.sheetSyncStatus, 'synced');
  assert.ok(saved.sheetSyncedAt);
  const broken = createSheetSyncService({ recordSyncSuccess() { throw new Error('offline'); } }, client);
  assert.deepEqual(await broken.syncToGoogleSheets(row), { success: true, response: 'response', bookkeepingFailed: true });
  assert.equal(count, 3);
});

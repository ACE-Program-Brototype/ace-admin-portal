import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { localDatabase } from './helpers/api.js';
import { adminRepository as admins } from '../src/repositories/adminRepository.js';
import { contactRepository as contacts } from '../src/repositories/contactRepository.js';
import { maintenanceRepository as maintenance } from '../src/repositories/maintenanceRepository.js';
import { ensureRootAdmin, seedDatabase } from '../src/services/maintenance/seedService.js';
import { importFromGoogleSheet, mapSheetRow } from '../src/services/maintenance/sheetImportService.js';
import { markCurrentEnquiriesAsBrototype } from '../src/services/maintenance/categories.js';
import { parseCSV, parseTimestamp } from '../src/utils/sheetCsv.js';
import { execute, runIfMain } from '../src/scripts/runner.js';
import { confirmed, seedSettings } from '../src/config/maintenance.js';

test('all commands are inert on import and reject unsafe sample targets', async () => {
  for (const file of ['cloneToTestDb', 'importFromGoogleSheet', 'markCurrentEnquiriesAsBrototype', 'seedAdmin', 'seedDatabase']) {
    await import('../src/scripts/' + file + '.js');
  }
  assert.equal(mongoose.connection.readyState, 0);
  assert.throws(() => seedSettings({ NODE_ENV: 'production' }, []), /production/);
  assert.throws(() => seedSettings({ MONGODB_DB_NAME: 'ace' }, []), /test database/);
  assert.equal(confirmed([], 'ace-test'), false);
  assert.throws(() => confirmed(['--apply'], 'ace-test'), /confirmation/);
  assert.equal(confirmed(['--apply', '--confirm=ace-test'], 'ace-test'), true);
});

test('CLI disconnects before reporting success or a sanitized failure', async () => {
  for (const failed of [false, true]) {
    const calls = [];
    const runtime = { argv: ['node', 'fixture.js'], env: {}, stdout: { write: value => calls.push(value) },
      stderr: { write: value => calls.push(value) } };
    await runIfMain(pathToFileURL('fixture.js').href, () => execute(() => {
      calls.push('work');
      if (failed) throw new Error('PRIVATE');
      return { inserted: 1 };
    }, {}, { connect: () => calls.push('connect'), disconnect: () => calls.push('disconnect') }), runtime);
    assert.deepEqual(calls.slice(0, 3), ['connect', 'work', 'disconnect']);
    assert.equal(calls.length, 4);
    assert.doesNotMatch(calls[3], /PRIVATE/);
    assert.equal(runtime.exitCode, failed ? 1 : undefined);
  }
});

test('root repair keeps existing password, synthetic fixtures repeat safely and clean is explicit', async t => {
  await localDatabase(t);
  const root = { email: 'bootstrap@example.test', name: 'Fixture', password: randomUUID(), phone: '000' };
  const repositories = { admins, contacts, maintenance };
  await assert.rejects(ensureRootAdmin(admins, { email: root.email }), /ADMIN_NAME/);
  await admins.create({ email: root.email, password: root.password, name: root.name });
  const settings = { root: { ...root, password: randomUUID() } };
  const first = await seedDatabase(repositories, settings);
  assert.equal(first.admins, 4);
  assert.equal(first.inserted, 32);
  const login = await admins.findForLogin(root.email);
  assert.equal(login.account.isSuperAdmin, true);
  assert.equal(login.account.phone, root.phone);
  assert.ok(await login.matchesPassword(root.password));
  const repeat = await seedDatabase(repositories, settings);
  assert.equal(repeat.inserted, 0);
  assert.equal(repeat.skipped, 32);
  assert.deepEqual(repeat.submissions, first.submissions);
  assert.equal((await seedDatabase(repositories, { ...settings, clean: true })).preview, true);
  assert.deepEqual(await maintenance.summarizeSeed(), first.submissions);
  assert.equal((await seedDatabase(repositories, { ...settings, clean: true, apply: true })).inserted, 32);
  const preview = await markCurrentEnquiriesAsBrototype(maintenance, false);
  assert.equal(preview.remaining, 16);
  const applied = await markCurrentEnquiriesAsBrototype(maintenance, true);
  assert.deepEqual(applied, { total: 32, updated: 16, brototype: 32 });
  assert.equal((await markCurrentEnquiriesAsBrototype(maintenance, true)).updated, 0);
});

test('root creation and seed failures stop before subsequent writes', async t => {
  await localDatabase(t);
  const root = { email: 'seed@example.test', name: 'Root', password: randomUUID() };
  assert.equal((await ensureRootAdmin(admins, root)).created, true);
  assert.ok(await (await admins.findForLogin(root.email)).matchesPassword(root.password));
  assert.equal((await markCurrentEnquiriesAsBrototype(maintenance, true)).updated, 0);
  const failure = { findByEmail() { throw new Error('offline'); } };
  await assert.rejects(seedDatabase({ admins: failure, contacts, maintenance }, { root }), /offline/);
  assert.equal((await maintenance.categories()).total, 0);
});

test('CSV parser, timestamps, inferred batches and three-field import matching', async t => {
  await localDatabase(t);
  assert.deepEqual(parseCSV('a,"b,c","d""e"\r\n"x\ny",z\n\n'), [['a', 'b,c', 'd"e'], ['x\ny', 'z'], ['']]);
  assert.equal(parseTimestamp('', () => 1), 1);
  assert.equal(parseTimestamp('invalid', () => 2), 2);
  assert.deepEqual(parseTimestamp('12/03/2024'), new Date(2024, 2, 12));
  const row = '12/03/2024 08:15:00,Example,User@example.org,+1-234567890,,,,Batch: A123';
  const fields = mapSheetRow(parseCSV(row)[0]);
  assert.equal(fields.email, 'user@example.org');
  assert.equal(fields.phone, '1234567890');
  assert.equal(fields.batchNumber, 'A123');
  assert.equal(fields.isBrototypeStudent, 'yes');
  assert.deepEqual(fields.createdAt, new Date(2024, 2, 12, 8, 15));
  const sheets = { fetchCsv: () => ['header', row, row + ' extra', ',,,'].join('\n') };
  assert.deepEqual(await importFromGoogleSheet(contacts, sheets), { total: 3, inserted: 2, skipped: 1 });
  assert.deepEqual(await importFromGoogleSheet(contacts, sheets), { total: 3, inserted: 0, skipped: 3 });
  assert.equal((await importFromGoogleSheet(contacts, { fetchCsv: () => '' })).total, 0);
});

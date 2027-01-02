import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseContactForm, parseContactList } from '../src/validators/contact.js';
import { submissionDateRange } from '../src/utils/submissionDateRange.js';
import { formatSubmission } from '../src/presenters/contact.js';
import { createContactService } from '../src/services/contactService.js';

test('contact parser, legacy aliases, fallback history and provider independence', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('automatic sync'));
  assert.throws(() => parseContactForm({ isBrototypeStudent: true, domain: 'invalid' }),
    error => Object.keys(error.errors).join(',') === 'name,email,phone,batchNumber,domain');
  assert.equal(parseContactList({ status: 'synced' }).sheetSyncStatus, 'synced');
  assert.equal(parseContactList({ status: 'connected' }).status, 'CONNECTED');
  const row = { statusHistory: [], message: 'Legacy' };
  const result = formatSubmission(row);
  assert.equal(formatSubmission(result).statusHistory.length, 1);
  assert.equal(row.statusHistory.length, 0);
  const service = createContactService({ findDuplicate: () => false, createSubmission: () => row });
  await service.submitContact({});
  assert.equal(fetch.mock.callCount(), 0);
});

test('IST calendar days accept ISO offsets, leap days and one-sided filters', () => {
  const day = submissionDateRange('2024-02-29');
  assert.deepEqual(day, { from: new Date('2024-02-28T18:30:00Z') });
  assert.deepEqual(day, submissionDateRange('2024-02-28T19:00:00Z'));
  assert.deepEqual(day, submissionDateRange('2024-02-29T00:00'));
  assert.deepEqual(day, submissionDateRange('2024-02-29T01:00:00+05:30'));
  assert.equal(submissionDateRange('2025-02-29'), null);
  assert.equal(submissionDateRange('2026-12-31', '2026-12-30'), null);
  assert.deepEqual(submissionDateRange(undefined, '2024-02-29'), { until: new Date('2024-02-29T18:30:00Z') });
});

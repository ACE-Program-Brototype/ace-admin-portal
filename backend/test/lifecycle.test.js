import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertTransition, normalizeEvaluation, buildLifecycleChange } from '../src/policies/lifecycle.js';
import { summarizeContactStats } from '../src/policies/contactStats.js';
import { createContactService } from '../src/services/contactService.js';
import { ContactSubmission } from '../src/models/ContactSubmission.js';

const allowed = {
  ENQUIRED: 'CONNECTED FOLLOW_UP_REQUIRED REJECTED_ON_CALL',
  CONNECTED: 'FOLLOW_UP_REQUIRED PREPARATION FORGE SCHEDULED REJECTED REJECTED_ON_CALL',
  FOLLOW_UP_REQUIRED: 'CONNECTED PREPARATION FORGE SCHEDULED SELECTED REJECTED REJECTED_ON_CALL ONBOARDED',
  PREPARATION: 'FOLLOW_UP_REQUIRED FORGE SCHEDULED REJECTED',
  FORGE: 'FOLLOW_UP_REQUIRED SCHEDULED SELECTED REJECTED',
  SCHEDULED: 'SELECTED REJECTED',
  SELECTED: 'ONBOARDED',
  REJECTED: 'CONNECTED',
  REJECTED_ON_CALL: 'CONNECTED',
  ONBOARDED: ''
};

test('100 transition pairs with and without override, including evaluation edits', () => {
  for (const [current, next] of Object.entries(allowed)) {
    for (const target of Object.keys(allowed)) {
      const transition = () => assertTransition(current, target, false);
      if (current === target || next.split(' ').includes(target)) assert.doesNotThrow(transition);
      else assert.throws(transition, { status: 400 });
      assertTransition(current, target, true);
      if (current === target) {
        const evaluation = normalizeEvaluation({ status: current, feedback: 'OK', scheduledAt: '2026-01-01' });
        assert.throws(() => buildLifecycleChange(evaluation, evaluation), { status: 400 });
        assert.equal(buildLifecycleChange(evaluation, { ...evaluation, notes: 'note' }).status, current);
      }
    }
  }
});

test('zero-filled stats and independent system histories', () => {
  const stats = summarizeContactStats(0, []);
  assert.deepEqual(Object.keys(stats.byStatus).sort(), Object.keys(allowed).sort());
  assert.equal(Object.values(stats.byStatus).reduce((a, b) => a + b), 0);
  const first = new ContactSubmission();
  const next = new ContactSubmission();
  first.statusHistory.pop();
  assert.equal(next.statusHistory.length, 1);
  assert.ok(next.statusHistory[0].changedAt instanceof Date);
  assert.match(next.statusHistory[0].changedByName, /System/);
});

test('same-status scheduling, feedback updates and rejection before any write', async () => {
  const row = { status: 'SCHEDULED', scheduledAt: new Date('2026-01-01'), meetLink: 'existing' };
  const schedule = { status: row.status, scheduledAt: row.scheduledAt };
  assert.throws(() => buildLifecycleChange(row, normalizeEvaluation(schedule)), { status: 400 });
  const cleared = buildLifecycleChange(row, normalizeEvaluation({ ...schedule, meetLink: '' }));
  assert.equal(cleared.meetLink, '');
  assert.equal(buildLifecycleChange({ status: 'SELECTED' }, normalizeEvaluation({ status: 'SELECTED', feedback: ' OK ' })).feedback, 'OK');
  const service = createContactService({ prepareLifecycleEdit: () => ({
    row, commitLifecycle: () => assert.fail('should not write')
  }) });
  for (const body of [{ status: 'REJECTED' }, { status: 'SCHEDULED', scheduledAt: 'bad' }]) {
    await assert.rejects(service.updateLifecycle('0'.repeat(24), { ...body, adminOverride: true }, {}, {}), { status: 400 });
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateBounds, dateError, emptyDates, formatSubmissionTime, monthOptions, months, yearOptions
} from '../src/utils/submissionDates.ts';

test('year shortcuts roll over at IST midnight and allow manual years', () => {
  const now = new Date('2025-12-31T18:30:00Z');
  assert.deepEqual(yearOptions('', now), ['All years', '2026', '2025', '2024', '2023', '2022']);
  assert.equal(yearOptions('', new Date(now.getTime() - 1))[1], '2025');
  assert.equal(yearOptions('2018', now)[0], '2018');
});

test('calendar selections use first and last dates including leap years', () => {
  for (const [year, month, startDate, endDate] of [
    ['', '', '', ''],
    ['2026', '', '2026-01-01', '2026-12-31'],
    ['2026', 'December', '2026-12-01', '2026-12-31'],
    ['2024', 'February', '2024-02-01', '2024-02-29'],
    ['2026', 'February', '2026-02-01', '2026-02-28'],
    ['0001', 'January', '0001-01-01', '0001-01-31'],
    ['9999', 'December', '9999-12-01', '9999-12-31']
  ]) {
    const draft = { ...emptyDates, year, month, startDate: '2020-01-01' };
    assert.equal(dateError(draft), undefined);
    assert.deepEqual(dateBounds(draft), { startDate, endDate });
  }
});

test('calendar mode requires a valid year and a selected month or no month', () => {
  for (const year of ['', '20', '202x', '0000', '12345']) {
    assert.ok(dateError({ ...emptyDates, year, month: 'December' }));
  }
  assert.ok(dateError({ ...emptyDates, year: '2026', month: 'dec' }));
});

test('custom ranges ignore calendar fields and support either boundary', () => {
  const draft = { ...emptyDates, mode: 'range', year: '20', month: 'dec' };
  for (const dates of [{ startDate: '2026-12-01', endDate: '' }, { startDate: '', endDate: '2026-12-31' }]) {
    assert.equal(dateError({ ...draft, ...dates }), undefined);
    assert.deepEqual(dateBounds({ ...draft, ...dates }), dates);
  }
  assert.ok(dateError({ ...draft, startDate: '2026-12-02', endDate: '2026-12-01' }));
});

test('month search prioritizes matches without losing any options', () => {
  assert.deepEqual(monthOptions(''), ['All months', ...months]);
  assert.deepEqual(monthOptions('jU').slice(0, 2), ['June', 'July']);
  assert.equal(monthOptions('dec')[0], 'December');
  assert.equal(new Set(monthOptions('dec')).size, 13);
});

test('displayed submission dates cross midnight in IST', () => {
  assert.match(formatSubmissionTime('2026-11-30T18:29:59Z'), /30 Nov.*IST/);
  assert.match(formatSubmissionTime('2026-11-30T18:30:00Z'), /01 Dec.*IST/);
});

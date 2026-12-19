import assert from 'node:assert/strict';
import test from 'node:test';
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query';
import { callStatusMutationOptions } from '../src/queries/callStatus.ts';

const page = ['submissions', { page: 1 }];
const filtered = ['submissions', { search: 'Alice' }];
const dashboard = ['dashboard-overview'];
const detail = ['submission', 'a'];
const alice = { _id: 'a', callStatus: 'Not Connect', updatedAt: '2026-01-01', status: 'ENQUIRED' };
const bob = { ...alice, _id: 'b' };

function setup(t) {
  const client = new QueryClient();
  const list = { data: [alice, bob], page: 1, count: 2, total: 3, pages: 2 };
  client.setQueryData(page, list, { updatedAt: 1000 });
  client.setQueryData(filtered, { data: [alice] });
  client.setQueryData(dashboard, list);
  client.setQueryData(detail, alice);
  t.after(() => client.clear());
  return client;
}

test('each selection saves once and updates all matching caches without a list fetch', async (t) => {
  const client = setup(t);
  const calls = [];
  // Active observers would immediately refetch if the mutation invalidated these queries.
  for (const key of [page, dashboard, detail]) {
    const observer = new QueryObserver(client, {
      queryKey: key,
      staleTime: Infinity,
      queryFn: () => {
        calls.push('GET');
        return client.getQueryData(key);
      }
    });
    t.after(observer.subscribe(() => {}));
  }

  const save = async (id, callStatus) => {
    calls.push(['PATCH', id, callStatus]);
    assert.equal(client.getQueryData(page).data[0].callStatus, callStatus);
    return { ...alice, callStatus, updatedAt: '2026-02-01', status: 'CONNECTED' };
  };
  const mutation = new MutationObserver(client, callStatusMutationOptions('a', save));
  for (const value of ['Connect', 'Follow up Required', 'Not Connect']) {
    await mutation.mutate(value);
    assert.deepEqual(calls.splice(0), [['PATCH', 'a', value]]);
    const expected = { ...alice, callStatus: value, updatedAt: '2026-02-01' };
    for (const key of [page, filtered, dashboard]) {
      assert.deepEqual(client.getQueryData(key).data[0], expected);
    }
    assert.deepEqual(client.getQueryData(detail), expected);
    assert.equal(client.getQueryState(page).dataUpdatedAt, 1000);
    assert.equal(client.getQueryData(page).data[1], bob);
    assert.equal(client.getQueryData(page).total, 3);
  }
});

test('a failed save restores only its own field, with no retry or lost parallel update', async (t) => {
  const client = setup(t);
  const started = Promise.withResolvers();
  const request = Promise.withResolvers();
  let attempts = 0;
  const first = new MutationObserver(client, callStatusMutationOptions('a', () => {
    attempts++;
    started.resolve();
    return request.promise;
  }));
  const second = new MutationObserver(client, callStatusMutationOptions('b', async (_, value) =>
    ({ ...bob, callStatus: value })
  ));

  const failed = first.mutate('Connect');
  await started.promise;
  assert.equal(client.getQueryData(detail).callStatus, 'Connect');
  await second.mutate('Follow up Required');
  client.setQueryData(detail, (current) => ({ ...current, status: 'PREPARATION' }));
  request.reject(new Error('Save failed'));
  await assert.rejects(failed, /Save failed/);
  assert.equal(attempts, 1);
  assert.deepEqual(client.getQueryData(detail), { ...alice, status: 'PREPARATION' });
  assert.deepEqual(client.getQueryData(page).data, [alice, { ...bob, callStatus: 'Follow up Required' }]);
});

test('an older background refresh cannot undo a confirmed save', async (t) => {
  const client = setup(t);
  const old = client.getQueryData(page);
  const refresh = Promise.withResolvers();
  const fetching = client.fetchQuery({ queryKey: page, queryFn: () => refresh.promise });
  const mutation = new MutationObserver(client, callStatusMutationOptions('a', async () =>
    ({ ...alice, callStatus: 'Connect' })
  ));
  await mutation.mutate('Connect');
  refresh.resolve(old);
  await fetching;
  assert.equal(client.getQueryData(page).data[0].callStatus, 'Connect');
});

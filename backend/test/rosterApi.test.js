import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api } from './helpers/api.js';

test('protected student routes retain create, edit and list contracts', async t => {
  const { asRoot, request } = await api(t);
  await request('POST', '/api/students', 401, {});
  const profile = { aceId: 'ACE321', name: 'Example Student', stack: 'MERN', batch: 'BCE100' };
  const { id } = await asRoot('POST', 'students', 201, profile);
  assert.equal((await asRoot('PATCH', 'students/' + id, 200, { stack: 'Python' })).id, id);
  const { data } = await asRoot('GET', 'students', 200);
  assert.equal(data[0].stack, 'Python');
  assert.equal(data[0].id, id);
});

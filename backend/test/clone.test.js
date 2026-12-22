import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { localDatabase } from './helpers/api.js';
import { cloneRepository } from '../src/repositories/cloneRepository.js';
import { planClone, applyClone } from '../src/services/maintenance/cloneService.js';

test('clone refuses identical names, protected targets, unapproved scope and missing confirmation', async () => {
  const scope = { source: 'source', target: 'target-test', collections: ['students'] };
  await assert.rejects(planClone({}, { ...scope, source: scope.target }), /Distinct/);
  await assert.rejects(planClone({}, { ...scope, target: 'ace' }), /dedicated test/);
  await assert.rejects(planClone({}, { ...scope, collections: ['admins'] }), /Select/);
  await assert.rejects(applyClone({}, scope), /confirmation/);
});

test('preview, failed staging, retry, empty collections, bounded copy and indexes', async t => {
  let target;
  await localDatabase(t, () => target?.dropDatabase());
  const source = mongoose.connection.db;
  const client = mongoose.connection.getClient();
  target = client.db(source.databaseName + '_test');
  const students = source.collection('students');
  await students.insertMany(Array.from({ length: 251 }, (_, index) => ({
    name: 'Private', aceId: 'ACE' + (500 + index), email: 'private@example.org'
  })));
  await students.createIndex({ aceId: 1 }, { unique: true });
  await source.createCollection('contactsubmissions');
  await target.collection('students').insertOne({ previous: true });
  const repo = cloneRepository(client);
  const scope = { source: source.databaseName, target: target.databaseName, collections: ['students', 'contactsubmissions'] };
  const plan = await planClone(repo, scope);
  assert.deepEqual(plan.counts, { students: 251, contactsubmissions: 0 });
  const prior = () => target.collection('students').countDocuments({ previous: true });
  assert.equal(await prior(), 1);
  const wrong = { ...plan, counts: { ...plan.counts, contactsubmissions: 1 } };
  await assert.rejects(applyClone(repo, wrong, scope.target), /mismatch/);
  assert.equal(await prior(), 1);
  assert.equal((await target.listCollections().toArray()).length, 1);
  const broken = { ...repo, async createStage(db, name) {
    if (name === 'contactsubmissions') throw new Error('copy interrupted');
    return repo.createStage(db, name);
  } };
  await assert.rejects(applyClone(broken, plan, scope.target), /interrupted/);
  assert.equal(await prior(), 1);
  await applyClone(repo, plan, scope.target);
  assert.equal(await prior(), 0);
  assert.equal(await target.collection('students').countDocuments(), 251);
  assert.equal(await target.collection('students').countDocuments({ name: 'Private' }), 0);
  assert.ok((await target.collection('students').indexes()).find(index => index.name === 'aceId_1').unique);
  assert.equal(await target.collection('contactsubmissions').countDocuments(), 0);
});

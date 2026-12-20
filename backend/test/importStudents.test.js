import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { Student } from '../src/models/Student.js';
import { importStudents, migratePhotos, roster, verifyPhoto } from '../src/scripts/importStudents.js';

const sample = { name: 'Test student', batch: 'BCE123', stack: 'MERN' };
const checkPhoto = async () => Buffer.from('verified');
const write = { dryRun: false, checkPhoto };

test('only imports may omit ACE ID, and only ACE100 through ACE999 are valid', async () => {
  await assert.rejects(new Student(roster[0].profile).validate(), /aceId/);
  for (const aceId of [undefined, '', 'ACE099', 'ACE1000', 'ACE10a', 'ace123']) {
    await assert.rejects(new Student({ ...sample, aceId }).validate(), /aceId/);
  }
  for (const aceId of ['ACE100', 'ACE999']) {
    const manual = new Student({ ...sample, aceId });
    await manual.validate();
    assert.equal(manual.isIncomplete, false);
  }
  for (const bad of [{ github: 'javascript:void(0)' }, { email: 'incomplete' }, { batch: '' }]) {
    await assert.rejects(new Student({ ...sample, aceId: 'ACE100', ...bad }).validate());
  }
  await assert.rejects(verifyPhoto('data:image/webp,invalid', 'invalid'), /original WebP/);
});

test('one-time migration in an isolated local MongoDB collection', async t => {
  const db = await mongoose.createConnection('mongodb://127.0.0.1:27017/ace_student_import_tests', {
    autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 3000
  }).asPromise();
  const name = 'test_' + new mongoose.Types.ObjectId();
  const Model = db.model('Student', Student.schema, name);
  t.after(async () => {
    try { await db.db.dropCollection(name); } finally { await db.close(); }
  });
  const all = () => Model.find().sort({ sourceKey: 1 }).lean();

  await t.test('dry run and a failed photo check do not create any collection', async () => {
    const preview = await importStudents(Model, { checkPhoto });
    assert.deepEqual(preview, { dryRun: true, existing: 0, pending: 11, inserted: 0 });
    await assert.rejects(importStudents(Model, {
      dryRun: false, checkPhoto: async () => { throw new Error('bad photo'); }
    }), /bad photo/);
    assert.equal(await db.db.listCollections({ name }).hasNext(), false);
  });

  await t.test('two runs retain all original details without adding missing data', async () => {
    const first = await importStudents(Model, write);
    assert.equal(first.inserted, 11);
    const original = await all();
    assert.equal(original.length, 11);
    assert.equal(new Set(original.map(doc => doc.sourceKey)).size, 11);
    assert.equal(original.filter(doc => doc.linkedin).length, 11);
    assert.equal(original.filter(doc => doc.github).length, 10);
    for (const { profile } of roster) {
      const doc = original.find(row => row.sourceKey === profile.sourceKey);
      const { _id, createdAt, updatedAt, ...fields } = doc;
      assert.deepEqual(fields, profile);
      assert.equal('email' in doc || 'aceId' in doc, false);
      assert.equal(Model.hydrate(doc).isIncomplete, true);
    }
    assert.equal((await importStudents(Model, write)).inserted, 0);
    assert.deepEqual(await all(), original);
  });

  await t.test('completed profiles, changed photos and timestamps survive reruns', async () => {
    const doc = await Model.findOne({ sourceKey: roster[0].profile.sourceKey });
    doc.aceId = 'ACE100';
    doc.email = 'same@example.org';
    doc.name = 'Edited';
    doc.photoUrl = 'https://example.org/edited.webp';
    await doc.save();
    assert.equal(doc.isIncomplete, false);
    const before = await all();
    await importStudents(Model, write);
    assert.deepEqual(await all(), before);
  });

  await t.test('Cloudinary retries leave edited photos alone and verify before replacing', async () => {
    let calls = 0;
    const upload = async key => {
      calls++;
      return { photoUrl: 'https://res.cloudinary.com/test/' + key, photoPublicId: key };
    };
    const before = await all();
    assert.equal((await migratePhotos(Model, { checkPhoto, upload })).pending, 10);
    assert.equal(calls, 0);
    await assert.rejects(migratePhotos(Model, {
      ...write, upload, checkPhoto: async url => {
        if (url.startsWith('https://res.cloudinary.com/')) throw new Error('different photo');
        return checkPhoto();
      }
    }), /different photo/);
    assert.deepEqual(await all(), before);
    const race = roster[1].profile.sourceKey;
    const result = await migratePhotos(Model, { ...write, upload: async key => {
      if (key === race) await Model.updateOne({ sourceKey: key }, { $unset: { photoUrl: 1 } });
      return upload(key);
    } });
    assert.equal(result.migrated, 9);
    const after = await all();
    assert.equal(after.find(doc => doc.sourceKey === race).photoUrl, undefined);
    assert.equal(after.find(doc => doc.aceId === 'ACE100').photoUrl, 'https://example.org/edited.webp');
    const count = calls;
    assert.equal((await migratePhotos(Model, { ...write, upload })).pending, 0);
    assert.equal(calls, count);
    await importStudents(Model, write);
    assert.deepEqual(await all(), after);
  });

  await t.test('shared fields are allowed, concurrent duplicate ACE IDs are not', async () => {
    const fields = { ...sample, email: 'same@example.org', github: 'https://github.com/example' };
    await Model.create({ ...fields, aceId: 'ACE101' });
    const results = await Promise.allSettled([1, 2].map(() => Model.create({ ...fields, aceId: 'ACE102' })));
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.find(r => r.status === 'rejected').reason.code, 11000);
    assert.equal((await importStudents(Model, write)).distinct, 11);
    assert.equal(await Model.countDocuments(), 13);
  });
});

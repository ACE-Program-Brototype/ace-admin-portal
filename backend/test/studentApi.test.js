import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import mongoose from 'mongoose';
import { Student } from '../src/models/Student.js';
import { receiveStudentPhoto } from '../src/middleware/studentPhoto.js';
import { v2 as cloudinary } from 'cloudinary';
import { hasCloudinaryConfig } from '../src/services/studentPhotos.js';

test('Cloudinary accepts a URL or all three account settings', () => {
  const keys = { CLOUDINARY_API_KEY: '123', CLOUDINARY_API_SECRET: 'test' };
  assert.equal(hasCloudinaryConfig(keys), false);
  assert.equal(hasCloudinaryConfig({ ...keys, CLOUDINARY_CLOUD_NAME: 'example' }), true);
  assert.equal(hasCloudinaryConfig({ CLOUDINARY_URL: 'cloudinary://test:test@example' }), true);
});
import { listStudents, saveStudent } from '../src/controllers/studentController.js';

test('student HTTP handlers with isolated local MongoDB', async t => {
  const database = 'ace_students_test_' + new mongoose.Types.ObjectId();
  await mongoose.connect('mongodb://127.0.0.1:27017/' + database, { serverSelectionTimeoutMS: 3000 });
  t.after(async () => {
    await Student.collection.drop();
    await mongoose.disconnect();
  });
  await Student.init();
  const app = express();
  app.use(express.json());
  app.get('/', listStudents);
  app.post('/', receiveStudentPhoto, saveStudent);
  app.patch('/:id', receiveStudentPhoto, saveStudent);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');

  async function request(path, status, body) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/' + path, {
      method: body ? (path ? 'PATCH' : 'POST') : 'GET',
      headers: body instanceof FormData ? {} : { 'Content-Type': 'application/json' },
      body: body instanceof FormData ? body : JSON.stringify(body)
    });
    const result = await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    return result;
  }

  const profile = { name: 'Test Student', batch: 'BCR306', stack: 'C++', email: 'same@example.org' };
  await request('', 400, profile);
  await request('', 400, { ...profile, aceId: 'ACE100', photoPublicId: 'invalid' });
  await request('', 400, { ...profile, aceId: 'ACE099' });
  const { id } = await request('', 201, { ...profile, aceId: 'ACE100' });
  await request('', 409, { ...profile, aceId: 'ACE100' });
  await request('', 201, { ...profile, aceId: 'ACE101' });
  await request(id, 400, { aceId: '' });
  await request(id, 400, { photoUrl: 'invalid' });
  await request(id, 200, { email: '' });
  assert.equal((await Student.findById(id)).email, undefined);
  await request('?limit=0', 400);
  const result = await request('?search=c%2B%2B&limit=1&page=2', 200);
  assert.equal(result.total, 2);
  assert.equal(result.data.length, 1);
  assert.equal(result.page, 2);

  // Simulate an existing profile that predates mandatory ACE IDs.
  const legacy = { ...profile, internalNote: 'private' };
  await assert.rejects(new Student(legacy).validate(), /aceId/);
  const { insertedId } = await Student.collection.insertOne(legacy);
  const imported = await Student.findById(insertedId);
  await request(imported.id, 200, { name: 'Updated' });
  const incomplete = await request('?incomplete=true', 200);
  assert.equal(incomplete.total, 1);
  assert.equal(incomplete.data[0].name, 'Updated');
  assert.equal(incomplete.data[0].internalNote, undefined);
  assert.equal(incomplete.data[0].isIncomplete, true);
  await request(imported.id, 409, { aceId: 'ACE100' });
  await request(imported.id, 200, { aceId: 'ACE999' });
  await request(imported.id, 400, { aceId: '' });
  assert.equal((await request('?incomplete=true', 200)).total, 0);

  await t.test('concurrent submissions reserve an ACE ID only once', async () => {
    const results = await Promise.allSettled([1, 2].map(() => Student.create({ ...profile, aceId: 'ACE102' })));
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.find(r => r.status === 'rejected').reason.code, 11000);
  });

  await t.test('multipart photo create, replace, rejection and cleanup', async t => {
    const original = process.env;
    process.env = { ...original };
    delete process.env.CLOUDINARY_API_SECRET;
    t.after(() => {
      process.env = original;
    });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ+QAAAAASUVORK5CYII=', 'base64');
    function form(fields = {}, bytes = png) {
      const data = new FormData();
      for (const [key, value] of Object.entries(fields)) data.set(key, value);
      data.set('photo', new Blob([bytes], { type: 'image/png' }), 'test.png');
      return data;
    }
    delete process.env.CLOUDINARY_URL;
    await request(id, 503, form());
    process.env.CLOUDINARY_URL = 'cloudinary://test:test@example';
    const upload = t.mock.method(cloudinary.uploader, 'upload', async (data, options) => {
      assert.equal(options.asset_folder, process.env.CLOUDINARY_ASSET_FOLDER || 'ACE-students-images');
      assert.equal(data, 'data:image/png;base64,' + png.toString('base64'));
      return { public_id: options.public_id, secure_url: 'https://res.cloudinary.com/example/' + options.public_id };
    });
    const destroy = t.mock.method(cloudinary.uploader, 'destroy', async () => ({}));
    await request(id, 400, form({}, 'not an image'));
    await request(id, 413, form({}, Buffer.alloc(5 * 1024 * 1024 + 1)));
    await request('', 400, form(profile));
    assert.equal(upload.mock.callCount(), 0);
    const creation = form({ ...profile, aceId: 'ACE333' });
    const added = await request('', 201, creation);
    const first = await Student.findById(added.id);
    assert.match(first.photoPublicId, /^ace\/students\//);
    await request(added.id, 200, form());
    const changed = await Student.findById(added.id);
    assert.notEqual(changed.photoUrl, first.photoUrl);
    await request('', 409, creation);
    assert.equal(destroy.mock.callCount(), 1);
    upload.mock.mockImplementation(async () => { throw new Error('Upload failed'); });
    await request(added.id, 502, form());
    await request(added.id, 200, { name: 'Renamed' });
    assert.equal((await Student.findById(added.id)).photoUrl, changed.photoUrl);
  });
});

test('student IDs and profile links are validated', async () => {
  const sample = { name: 'Test student', batch: 'BCE123', stack: 'MERN' };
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
});

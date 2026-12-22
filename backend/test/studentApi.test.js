import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Student } from '../src/models/Student.js';
import { api } from './helpers/api.js';
import { hasCloudinaryConfig } from '../src/config/photos.js';
import { createPhotos } from '../src/providers/studentPhotos.js';
import { createStudentService } from '../src/services/studentService.js';
import { StudentWriteError } from '../src/utils/studentWriteError.js';
import { parseStudentList } from '../src/validators/student.js';

test('Cloudinary accepts a URL or all three account settings', () => {
  const keys = { CLOUDINARY_API_KEY: '123', CLOUDINARY_API_SECRET: 'test' };
  assert.equal(hasCloudinaryConfig(keys), false);
  assert.equal(hasCloudinaryConfig({ ...keys, CLOUDINARY_CLOUD_NAME: 'example' }), true);
  assert.equal(hasCloudinaryConfig({ CLOUDINARY_URL: 'cloudinary://test:test@example' }), true);
});

test('student HTTP handlers with isolated local MongoDB', async t => {
  const env = { CLOUDINARY_ASSET_FOLDER: 'test-folder' };
  const uploader = {};
  const photos = createPhotos(env, async () => uploader);
  const { asRoot } = await api(t, { photos });
  function request(path, status, body) {
    const method = body ? (path ? 'PATCH' : 'POST') : 'GET';
    return asRoot(method, 'students/' + path, status, body);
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
  assert.equal((await request('?page=999', 200)).page, 1);
  for (const search of ['ACE100', 'Test', 'BCR306', 'C++', 'same@example.org']) {
    assert.ok((await request('?search=' + encodeURIComponent(search), 200)).total > 0);
  }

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
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ+QAAAAASUVORK5CYII=', 'base64');
    function form(fields = {}, bytes = png) {
      const data = new FormData();
      for (const [key, value] of Object.entries(fields)) data.set(key, value);
      data.set('photo', new Blob([bytes], { type: 'image/png' }), 'test.png');
      return data;
    }
    await request(id, 503, form());
    env.CLOUDINARY_URL = 'cloudinary://test:test@example';
    const upload = uploader.upload = t.mock.fn(async (data, options) => {
      assert.equal(options.asset_folder, env.CLOUDINARY_ASSET_FOLDER);
      assert.equal(options.overwrite, false);
      assert.equal(options.cloud_name, 'example');
      if (data.startsWith('data:image/png')) assert.equal(data, 'data:image/png;base64,' + png.toString('base64'));
      return { public_id: options.public_id, secure_url: 'https://res.cloudinary.com/example/' + options.public_id };
    });
    const destroy = uploader.destroy = t.mock.fn( async () => ({}));
    await request(id, 400, form({}, 'not an image'));
    await request(id, 400, form({}, ''));
    const multiple = form();
    multiple.append('photo', multiple.get('photo'));
    await request(id, 400, multiple);
    await request(id, 400, form({a:1,b:2,c:3,d:4,e:5,f:6,g:7,h:8}));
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
    for (const [type, bytes] of [['image/jpeg', Buffer.from('ffd8ff', 'hex')], ['image/webp', 'RIFFxxxxWEBP']]) {
      const other = form();
      other.set('photo', new Blob([bytes], { type }), 'photo');
      await request(id, 200, other);
    }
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
  for (const bad of [{ github: 'javascript:void(0)' }, { github: 'https://test:pass@example.org' }, { linkedin: 'broken' }, { email: 'incomplete' }, { batch: '' }]) {
    await assert.rejects(new Student({ ...sample, aceId: 'ACE100', ...bad }).validate());
  }
});

test('invalid paging, cleanup refusal and uncertain writes', async () => {
  for (const limit of [[], '0', '1.2', '101', 2]) assert.throws(() => parseStudentList({ limit }));
  const removed = [];
  let failure = new StudentWriteError(true, 'aceId');
  const students = { prepareCreate: () => ({ validate() {}, commit() { throw failure; } }) };
  const photos = {
    configured: () => true, upload: async () => ({ photoPublicId: 'new' }),
    discard(id) { removed.push(id); throw new Error('unavailable'); }
  };
  const service = createStudentService(students, photos);
  await assert.rejects(service.persistStudent(null, {}, {}), { status: 409 });
  failure = new Error('timeout');
  await assert.rejects(service.persistStudent(null, {}, {}), /timeout/);
  assert.deepEqual(removed, ['new']);
});

test('provider prefers URL credentials and rejects mismatched IDs and insecure links', async () => {
  const env = {
    CLOUDINARY_URL: 'cloudinary://fixture:dummy@example',
    CLOUDINARY_CLOUD_NAME: 'other'
  };
  const file = { buffer: Buffer.from('sample'), mimetype: 'image/jpeg' };
  for (const mismatch of [true, false]) {
    const photos = createPhotos(env, () => ({
      upload(data, options) {
        assert.equal(options.cloud_name, 'example');
        assert.deepEqual(options.allowed_formats, ['jpg', 'jpeg', 'png', 'webp']);
        assert.equal(options.overwrite, false);
        return {
          public_id: mismatch ? 'other' : options.public_id,
          secure_url: mismatch ? 'https://res.cloudinary.com/example' : 'http://res.cloudinary.com/example'
        };
      }
    }));
    await assert.rejects(photos.upload(file), /Unexpected Cloudinary response/);
  }
});

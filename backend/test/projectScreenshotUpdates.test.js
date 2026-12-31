import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v2 as cloudinary } from 'cloudinary';
import { updateProject } from '../src/controllers/projectController.js';
import { Project } from '../src/models/Project.js';

const projectId = '65a000000000000000000001';
const studentId = '65a000000000000000000002';

function mockProject(t, { screenshotCount = 1, beforeUpload } = {}) {
  const cloudinaryUrl = process.env.CLOUDINARY_URL;
  process.env.CLOUDINARY_URL = 'cloudinary://fixture:fixture@fixture';
  t.after(() => {
    if (cloudinaryUrl === undefined) delete process.env.CLOUDINARY_URL;
    else process.env.CLOUDINARY_URL = cloudinaryUrl;
  });

  let project = new Project({
    _id: projectId,
    studentId,
    name: 'Example',
    description: 'Example project',
    screenshots: Array.from({ length: screenshotCount }, (_, index) => ({
      url: `https://example.org/${index}.png`,
      publicId: `ace/projects/original-${index}`,
    })),
  }).toObject();
  const uploaded = [];
  const discarded = [];

  t.mock.method(Project.collection, 'findOne', async () => ({ ...project }));
  const write = t.mock.method(Project.collection, 'findOneAndUpdate', async (filter, update) => {
    if (filter.__v !== (project.__v ?? null)) return null;
    project = { ...project, ...update.$set };
    return { ...project };
  });
  t.mock.method(cloudinary.uploader, 'upload', async (_, { public_id: id }) => {
    uploaded.push(id);
    await beforeUpload?.();
    return { public_id: id, secure_url: `https://res.cloudinary.com/fixture/${id}` };
  });
  t.mock.method(cloudinary.uploader, 'destroy', async id => { discarded.push(id); });

  function patch(body, images = []) {
    return new Promise((resolve, reject) => {
      const res = {
        statusCode: 200,
        status(code) { this.statusCode = code; return this; },
        json(data) { resolve({ code: this.statusCode, body: JSON.parse(JSON.stringify(data)) }); },
      };
      const files = images.map(content => ({ buffer: Buffer.from(content), mimetype: 'image/png' }));
      updateProject({ body, files: { screenshots: files }, params: { id: projectId }, student: { id: studentId } }, res, reject)
        .catch(reject);
    });
  }
  return { patch, uploaded, discarded, write, originalIds: project.screenshots.map(image => String(image._id)) };
}

test('screenshot uploads append and a stale retry cannot add duplicates', async t => {
  const { patch, uploaded, discarded, write, originalIds } = mockProject(t);
  const save = { expectedVersion: '0' };
  assert.equal((await patch({}, ['image'])).code, 400);
  const first = await patch(save, ['image']);
  const retry = await patch(save, ['image']);
  assert.equal(first.code, 200);
  assert.equal(retry.code, 409);
  assert.equal(first.body.data.screenshots[0]._id, originalIds[0]);
  assert.equal(first.body.data.screenshots.length, 2);
  assert.equal(uploaded.length, 1);
  assert.deepEqual(discarded, []);
  assert.equal(write.mock.callCount(), 1);
});

test('screenshot removals are explicit and a stale save cannot reintroduce removed images', async t => {
  const { patch, uploaded, discarded, write, originalIds } = mockProject(t, { screenshotCount: 5 });
  const save = { expectedVersion: 0 };
  assert.equal((await patch(save, ['extra image'])).code, 400);
  assert.equal(uploaded.length, 0);

  const replace = { ...save, removeScreenshotIds: JSON.stringify([originalIds[1]]) };
  const first = await patch(replace, ['replacement']);
  assert.equal(first.code, 200);
  assert.deepEqual(
    first.body.data.screenshots.slice(0, 4).map(image => image._id),
    [originalIds[0], originalIds[2], originalIds[3], originalIds[4]]
  );

  const removeReplacement = {
    expectedVersion: 1,
    removeScreenshotIds: [first.body.data.screenshots[4]._id],
  };
  const second = await patch(removeReplacement);
  assert.equal(second.code, 200);
  assert.equal(second.body.data.screenshots.length, 4);
  assert.equal((await patch(replace, ['replacement'])).code, 409);
  assert.equal(uploaded.length, 1);
  assert.deepEqual(discarded, ['ace/projects/original-1', uploaded[0]]);
  assert.equal(write.mock.callCount(), 2);
});

test('two concurrent copies of a screenshot save commit once and discard the losing upload', async t => {
  let releaseUploads;
  const bothUploading = new Promise(resolve => { releaseUploads = resolve; });
  let uploadCount = 0;
  const { patch, uploaded, discarded, write } = mockProject(t, {
    async beforeUpload() {
      uploadCount++;
      if (uploadCount === 2) releaseUploads();
      await bothUploading;
    },
  });
  const save = { expectedVersion: 0 };
  const responses = await Promise.all([patch(save, ['image']), patch(save, ['image'])]);
  assert.deepEqual(responses.map(response => response.code).sort(), [200, 409]);
  const { screenshots } = responses.find(response => response.code === 200).body.data;
  assert.equal(screenshots.length, 2);
  const publicId = screenshots[1].publicId;
  assert.deepEqual(discarded, uploaded.filter(id => id !== publicId));
  const results = await Promise.all(write.mock.calls.map(call => call.result));
  assert.equal(results.filter(Boolean).length, 1);
});

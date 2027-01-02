import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Student } from '../src/models/Student.js';
import { createPhotos } from '../src/providers/studentPhotos.js';
import { createProjectImages } from '../src/providers/projectImages.js';
import { hashPassword } from '../src/utils/password.js';
import { api } from './helpers/api.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ+QAAAAASUVORK5CYII=',
  'base64'
);
const pdf = Buffer.from('%PDF-1.4\n%test\n');

test('merged student auth, profile, resume and project APIs enforce isolation and layered persistence', async t => {
  const uploadedAssets = [];
  const discardedAssets = [];
  const uploader = {
    async upload(data, options) {
      uploadedAssets.push({ publicId: options.public_id, resourceType: options.resource_type, folder: options.asset_folder });
      return { public_id: options.public_id, secure_url: 'https://res.cloudinary.com/example/' + options.public_id };
    },
    async destroy(publicId, options) {
      discardedAssets.push({ publicId, resourceType: options.resource_type });
      return {};
    }
  };
  const env = {
    CLOUDINARY_URL: 'cloudinary://test:test@example',
    CLOUDINARY_ASSET_FOLDER: 'student-photos',
    CLOUDINARY_RESUME_FOLDER: 'student-resumes',
    CLOUDINARY_PROJECT_ASSET_FOLDER: 'project-images'
  };
  const photos = createPhotos(env, async () => uploader);
  const projectImages = createProjectImages(env, async () => uploader);
  const { request, root, origin } = await api(t, { photos, projectImages });

  const password = 'StudentPassword!1';
  const student = await Student.create({
    aceId: 'ACE450',
    name: 'Portal Student',
    batch: 'BCR450',
    stack: 'MERN',
    email: 'portal.student@example.test',
    password: await hashPassword(password)
  });

  // Validation and authentication checks
  await request('POST', '/api/auth/students/login', 400, { email: 'bad' });
  await request('POST', '/api/auth/students/login', 401, { email: student.email, password: 'wrong' });

  const loginResponse = await fetch(origin + '/api/auth/students/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: student.email, password })
  });
  assert.equal(loginResponse.status, 200);
  const loginBody = await loginResponse.json();
  const cookieHeader = loginResponse.headers.get('set-cookie');
  assert.match(cookieHeader, /studentToken=/);
  const studentToken = loginBody.token;
  assert.equal(loginBody.data.role, 'student');
  assert.equal(loginBody.data.password, undefined);

  // Admin/student token isolation
  await request('GET', '/api/auth/me', 401, undefined, studentToken);
  await request('GET', '/api/students/profile', 401, undefined, root.token);
  await request('GET', '/api/projects', 401, undefined, root.token);

  // Profile read via cookie
  const cookieProfile = await fetch(origin + '/api/students/profile', {
    headers: { cookie: cookieHeader.split(';')[0] }
  });
  assert.equal(cookieProfile.status, 200);
  assert.equal((await cookieProfile.json()).data.email, student.email);

  // Profile validation and multipart photo + PDF resume upload/replace/delete
  await request('PATCH', '/api/students/profile', 400, { name: 'Blocked' }, studentToken);
  await request('PATCH', '/api/students/profile', 400, {}, studentToken);

  const badPdf = new FormData();
  badPdf.set('resume', new Blob(['not-a-pdf'], { type: 'application/pdf' }), 'fake.pdf');
  await request('PATCH', '/api/students/profile', 400, badPdf, studentToken);

  const firstFiles = new FormData();
  firstFiles.set('github', 'https://github.com/student');
  firstFiles.set('photo', new Blob([png], { type: 'image/png' }), 'photo.png');
  firstFiles.set('resume', new Blob([pdf], { type: 'application/pdf' }), 'resume.pdf');
  const updated = await request('PATCH', '/api/students/profile', 200, firstFiles, studentToken);
  assert.equal(updated.data.github, 'https://github.com/student');
  assert.match(updated.data.photoUrl, /ace\/students\//);
  assert.match(updated.data.resumeUrl, /ace\/resumes\/.*\.pdf$/);
  assert.equal(uploadedAssets.at(-1).resourceType, 'raw');
  assert.equal(uploadedAssets.at(-1).folder, 'student-resumes');

  const deletedResume = await request('DELETE', '/api/students/profile/resume', 200, undefined, studentToken);
  assert.equal(deletedResume.data.resumeUrl, undefined);
  assert.ok(discardedAssets.some(item => item.resourceType === 'raw'));
  await request('DELETE', '/api/students/profile/resume', 404, undefined, studentToken);

  // Logout clears cookie
  const logoutResponse = await fetch(origin + '/api/auth/students/logout', { method: 'POST' });
  assert.equal(logoutResponse.status, 200);
  assert.match(logoutResponse.headers.get('set-cookie'), /studentToken=;/);

  // Project CRUD and uploads
  const noCover = new FormData();
  noCover.set('name', 'My Project');
  noCover.set('description', 'Long enough description');
  await request('POST', '/api/projects', 400, noCover, studentToken);

  const projectForm = new FormData();
  projectForm.set('name', 'My Project');
  projectForm.set('description', 'Long enough description');
  projectForm.set('status', 'completed');
  projectForm.set('coverImage', new Blob([png], { type: 'image/png' }), 'cover.png');
  projectForm.append('screenshots', new Blob([png], { type: 'image/png' }), 'shot1.png');
  const createdProject = await request('POST', '/api/projects', 201, projectForm, studentToken);
  const projectId = createdProject.data._id;
  assert.equal(createdProject.data.status, 'COMPLETED');
  assert.equal(createdProject.data.screenshots.length, 1);
  assert.equal(uploadedAssets.at(-1).folder, 'project-images');

  assert.equal((await request('GET', '/api/projects', 200, undefined, studentToken)).data.length, 1);
  assert.equal((await request('GET', '/api/projects/' + projectId, 200, undefined, studentToken)).data._id, projectId);
  await request('DELETE', '/api/projects/' + projectId, 200, undefined, studentToken);
  await request('GET', '/api/projects/' + projectId, 404, undefined, studentToken);
});

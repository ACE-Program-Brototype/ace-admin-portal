import 'dotenv/config';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Student } from '../models/Student.js';
import { uploadStudentPhoto } from '../services/studentPhotos.js';
import snapshot from './aceWebStudents.json' with { type: 'json' };

// Frozen copy of src/constants/studentsDatas.js. Never execute code from the source repo.
const revision = 'ffda21166b3aaa065103a06e7eabea672feca6dc';
const base = `https://raw.githubusercontent.com/ACE-Program-Brototype/ace-web/${revision}/assets/candidates/`;

export const roster = snapshot.map(({ file, sha256, ...fields }) => ({
  profile: { ...fields, photoUrl: base + encodeURIComponent(file) },
  sha256
}));

export async function verifyPhoto(url, expectedHash) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error(`Photo fetch failed (HTTP ${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.toString('ascii', 8, 12) !== 'WEBP' ||
      createHash('sha256').update(bytes).digest('hex') !== expectedHash) {
    throw new Error('Photo does not match the original WebP');
  }
  return bytes;
}

async function readImports(Model) {
  const rows = await Model.find({ sourceKey: /^ace-web:/ }, 'sourceKey photoUrl photoPublicId').lean();
  const byKey = new Map(rows.map(row => [row.sourceKey, row]));
  if (rows.length !== byKey.size || rows.some(row => !roster.some(r => r.profile.sourceKey === row.sourceKey))) {
    throw new Error('Unexpected or duplicate ace-web source keys in students');
  }
  return byKey;
}

export async function importStudents(Model, { dryRun = true, checkPhoto = verifyPhoto } = {}) {
  const keys = roster.map(r => r.profile.sourceKey);
  if (roster.length !== 11 || new Set(keys).size !== 11 || new Set(roster.map(r => r.sha256)).size !== 11) {
    throw new Error('Expected exactly 11 different source keys and photos');
  }
  const existing = await readImports(Model);
  const pending = roster.filter(r => !existing.has(r.profile.sourceKey));
  const inserts = [];
  for (const { profile } of pending) {
    if (!profile.sourceKey || 'aceId' in profile || 'email' in profile) {
      throw new Error('Invalid fields in the initial import');
    }
    const doc = new Model(profile);
    doc.$locals.initialImport = true;
    await doc.validate();
    doc.initializeTimestamps();
    inserts.push({ updateOne: {
      filter: { sourceKey: profile.sourceKey },
      update: { $setOnInsert: doc.toObject() },
      upsert: true
    } });
  }
  // Validate all pending originals before creating a collection, index or record.
  await Promise.all(pending.map(r => checkPhoto(r.profile.photoUrl, r.sha256)));
  const preview = { dryRun, existing: existing.size, pending: pending.length, inserted: 0 };
  if (dryRun) return preview;

  await Model.createIndexes();
  // Native operations avoid updating timestamps on an upsert that finds an existing record.
  const result = inserts.length ? await Model.collection.bulkWrite(inserts) : null;
  const saved = await readImports(Model);
  if (saved.size !== 11) throw new Error('Expected 11 distinct imports after migration');
  return { ...preview, inserted: result?.upsertedCount ?? 0, distinct: saved.size };
}

async function uploadPhoto(sourceKey, bytes) {
  return uploadStudentPhoto({ buffer: bytes, mimetype: 'image/webp' }, sourceKey.split(':')[1]);
}

export async function migratePhotos(Model, {
  dryRun = true, upload = uploadPhoto, checkPhoto = verifyPhoto
} = {}) {
  const existing = await readImports(Model);
  if (existing.size !== 11) throw new Error('Import the 11 student profiles first');
  const pending = roster.filter(({ profile }) => {
    const row = existing.get(profile.sourceKey);
    return row.photoUrl === profile.photoUrl && !('photoPublicId' in row);
  });
  const originals = await Promise.all(pending.map(r => checkPhoto(r.profile.photoUrl, r.sha256)));
  let migrated = 0;
  if (!dryRun) {
    for (const [i, { profile, sha256 }] of pending.entries()) {
      const { sourceKey, photoUrl } = profile;
      const asset = await upload(sourceKey, originals[i]);
      // Reused Cloudinary IDs must also serve the exact original bytes.
      await checkPhoto(asset.photoUrl, sha256);
      const result = await Model.updateOne({
        _id: existing.get(sourceKey)._id, sourceKey, photoUrl, photoPublicId: { $exists: false }
      }, { $set: { photoUrl: asset.photoUrl, photoPublicId: asset.photoPublicId } }, { runValidators: true });
      migrated += result.modifiedCount;
    }
  }
  const skipped = existing.size - (dryRun ? pending.length : migrated);
  return { dryRun, pending: pending.length, migrated, skipped };
}

async function run() {
  const args = process.argv.slice(2);
  if (args.some(arg => !['--dry-run', '--photos'].includes(arg))) throw new Error('Unexpected argument');
  if (!process.env.MONGODB_URI) throw new Error('Configure MONGODB_URI in backend/.env');
  mongoose.set('autoCreate', false);
  mongoose.set('autoIndex', false);
  try {
    const db = await connectDB();
    if (db?.connection.name !== 'ace') throw new Error('Expected the ace database');
    const migrate = args.includes('--photos') ? migratePhotos : importStudents;
    console.log(await migrate(Student, { dryRun: args.includes('--dry-run') }));
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error => {
    console.error(error.http_code ? `Cloudinary upload failed (HTTP ${error.http_code})` : error.message);
    process.exitCode = 1;
  });
}

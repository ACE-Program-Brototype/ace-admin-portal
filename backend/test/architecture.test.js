import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

test('runtime and maintenance workflows use repositories and isolated providers', async () => {
  const root = new URL('../src/', import.meta.url);
  for (const relative of await readdir(root, { recursive: true })) {
    const file = relative.replaceAll('\\', '/');
    if (!file.endsWith('.js')) continue;
    const source = await readFile(new URL(file, root), 'utf8');
    if (!/^(models|repositories)\//.test(file) && file !== 'config/db.js') {
      assert.doesNotMatch(source, /['"](?:mongoose|mongodb|[^'"]*\/models\/[^'"]*)['"]|\b(?:findByIdAndUpdate|countDocuments|updateMany|deleteMany|aggregate)\s*\(/, file);
    }
    if (/^(services|policies|validators)\//.test(file)) {
      assert.doesNotMatch(source, /['"](?:express|cloudinary|jsonwebtoken|multer)['"]|\b(?:req|res|process\.env)\./, file);
    }
    if (/^(controllers|routes|middleware)\//.test(file)) {
      assert.doesNotMatch(source, /\/(?:repositories|scripts|providers)\//, file);
    }
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDatabaseName, databaseSettings } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';

test('database defaults, explicit override and connection failure propagation', async () => {
  assert.equal(getDatabaseName({}), 'ace-test');
  assert.equal(getDatabaseName({ NODE_ENV: 'production' }), 'ace');
  assert.throws(() => databaseSettings({ NODE_ENV: 'production' }), /MONGODB_URI/);
  const settings = databaseSettings({ MONGODB_DB_NAME: 'isolated', MONGODB_URI: 'stub' });
  await assert.rejects(connectDB(settings, {
    async connect(uri, options) {
      assert.equal(uri, 'stub');
      assert.deepEqual(options, { dbName: 'isolated', serverSelectionTimeoutMS: 5000 });
      throw new Error('offline');
    }
  }), /offline/);
});

import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

const SOURCE_DB = process.env.SOURCE_DB_NAME || 'ace';
const TARGET_DB = process.env.TARGET_DB_NAME || 'ace-test';

const cloneDatabase = async () => {
  if (SOURCE_DB === TARGET_DB) {
    throw new Error(`Source and target databases must differ (got "${SOURCE_DB}")`);
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required in backend/.env');
  }

  await mongoose.connect(mongoUri, {
    dbName: SOURCE_DB,
    serverSelectionTimeoutMS: 5000
  });

  try {
    const client = mongoose.connection.getClient();
    const sourceDb = client.db(SOURCE_DB);
    const targetDb = client.db(TARGET_DB);

    const collections = await sourceDb.listCollections().toArray();
    logger.info(`[Clone DB] Found ${collections.length} collection(s) in "${SOURCE_DB}"`);

    for (const { name } of collections) {
      if (name.startsWith('system.')) continue;

      const sourceCol = sourceDb.collection(name);
      const targetCol = targetDb.collection(name);

      const docs = await sourceCol.find({}).toArray();
      await targetCol.deleteMany({});

      if (docs.length > 0) {
        await targetCol.insertMany(docs, { ordered: true });
      }

      const indexes = await sourceCol.indexes();
      for (const idx of indexes) {
        if (idx.name === '_id_') continue;
        const { key, name: indexName, v, ns, ...options } = idx;
        void v;
        void ns;
        await targetCol.createIndex(key, { ...options, name: indexName });
      }

      const targetCount = await targetCol.countDocuments();
      logger.success(
        `[Clone DB] "${SOURCE_DB}.${name}" -> "${TARGET_DB}.${name}": ${targetCount} document(s)`
      );
    }

    logger.success(`[Clone DB] Finished seeding "${TARGET_DB}" from "${SOURCE_DB}"`);
  } finally {
    await mongoose.disconnect();
  }
};

cloneDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    logger.error(`[Clone DB] Failed: ${error.message}`);
    process.exit(1);
  });

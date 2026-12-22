import { randomUUID } from 'node:crypto';

async function copyRows(source, destination, transform) {
  const cursor = source.find({}).batchSize(250);
  let index = 0;
  let batch = [];
  try {
    for await (const row of cursor) {
      batch.push(transform(row, index++));
      if (batch.length === 250) {
        await destination.insertMany(batch);
        batch = [];
      }
    }
    if (batch.length) await destination.insertMany(batch);
  } finally {
    await cursor.close();
  }
}

export function cloneRepository(client) {
  return {
    async sourceCount(database, name) {
      const source = client.db(database);
      const info = await source.listCollections({ name, type: 'collection' }).next();
      if (!info) throw new Error('Collection does not exist');
      return source.collection(name).countDocuments();
    },
    async createStage(database, name) {
      const target = client.db(database);
      const stage = await target.createCollection('stage_' + randomUUID());
      let published = false;
      return {
        async copy(databaseName, transform) {
          const source = client.db(databaseName).collection(name);
          await copyRows(source, stage, transform);
          for (const { key, name: indexName, ...options } of await source.indexes()) {
            delete options.v;
            delete options.ns;
            if (indexName !== '_id_') await stage.createIndex(key, { ...options, name: indexName });
          }
          return stage.countDocuments();
        },
        async publish() {
          await stage.rename(name, { dropTarget: true });
          published = true;
        },
        async discard() {
          if (!published) await stage.drop();
        }
      };
    }
  };
}

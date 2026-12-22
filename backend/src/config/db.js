import mongoose from 'mongoose';
import { databaseSettings } from './env.js';

export { getDatabaseName } from './env.js';

export function connectDB({ uri, dbName } = databaseSettings(), client = mongoose) {
  return client.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
}

export const disconnectDB = () => mongoose.disconnect();

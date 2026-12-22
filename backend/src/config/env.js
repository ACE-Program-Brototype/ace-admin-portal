export function getDatabaseName(env = process.env) {
  return env.MONGODB_DB_NAME || (env.NODE_ENV === 'production' ? 'ace' : 'ace-test');
}

export function databaseSettings(env = process.env) {
  if (env.NODE_ENV === 'production' && !env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  return { uri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017', dbName: getDatabaseName(env) };
}

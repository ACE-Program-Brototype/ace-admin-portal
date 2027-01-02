export function getDatabaseName(env = process.env) {
  return env.MONGODB_DB_NAME || (env.NODE_ENV === 'production' ? 'ace' : 'ace-test');
}

export function databaseSettings(env = process.env) {
  if (env.NODE_ENV === 'production' && !env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  return { uri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017', dbName: getDatabaseName(env) };
}

export function readSettings(env = process.env) {
  const port = Number(env.PORT || 5001);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid PORT');
  passwordRounds(env);
  return { port, database: databaseSettings(env), env };
}

export function required(env, key) {
  if (!env[key]?.trim()) throw new Error(key + ' is required');
  return env[key];
}

export const rootEmail = env => required(env, 'ADMIN_EMAIL').trim().toLowerCase();

export function authSettings(env) {
  return { secret: required(env, 'JWT_SECRET'), expiresIn: env.JWT_EXPIRES_IN || '7d', root: rootEmail(env) };
}

export function studentAuthSettings(env) {
  return {
    cookieName: env.STUDENT_TOKEN_COOKIE?.trim() || 'studentToken',
    maxAge: Number(env.COOKIE_MAX_AGE) || 7 * 24 * 60 * 60 * 1000,
    isProduction: env.NODE_ENV === 'production'
  };
}

export function passwordRounds(env = process.env) {
  const rounds = Number(env.BCRYPT_SALT_ROUNDS || 10);
  if (!Number.isInteger(rounds) || rounds < 4 || rounds > 31) throw new Error('Invalid BCRYPT_SALT_ROUNDS');
  return rounds;
}

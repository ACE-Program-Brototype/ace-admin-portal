import { rootEmail } from './env.js';

export function rootSettings(env) {
  return { email: rootEmail(env), name: env.ADMIN_NAME, password: env.ADMIN_PASSWORD, phone: env.ADMIN_PHONE };
}

export function requireTestTarget(name) {
  if (!name || !/(?:^|[-_])test(?:[-_]|$)/i.test(name)) {
    throw new Error('A dedicated test database is required');
  }
}

export function confirmed(args, name) {
  if (!args.includes('--apply')) return false;
  if (!name || !args.includes('--confirm=' + name)) throw new Error('Explicit database confirmation required');
  return true;
}

export function seedSettings(env, args) {
  if (env.NODE_ENV === 'production') throw new Error('Sample data is unavailable in production');
  requireTestTarget(env.MONGODB_DB_NAME);
  return {
    root: rootSettings(env), clean: args.includes('--clean'), apply: confirmed(args, env.MONGODB_DB_NAME)
  };
}

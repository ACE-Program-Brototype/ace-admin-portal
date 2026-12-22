import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import { databaseSettings } from '../config/env.js';

export async function execute(operation, settings, { connect = connectDB, disconnect = disconnectDB } = {}) {
  try {
    const connection = await connect(settings);
    return await operation(connection);
  } finally {
    await disconnect();
  }
}

export async function runIfMain(url, command, runtime = process) {
  const [, entry, ...args] = runtime.argv;
  if (!entry || url !== pathToFileURL(entry).href) return;
  dotenv.config({ processEnv: runtime.env });
  try {
    const result = await command(runtime.env, args);
    runtime.stdout.write(JSON.stringify(result) + '\n');
  } catch {
    runtime.stderr.write('Maintenance failed. Check settings, target confirmation and database access.\n');
    runtime.exitCode = 1;
  }
}

export function withDatabase(env, operation) {
  return execute(operation, databaseSettings(env));
}

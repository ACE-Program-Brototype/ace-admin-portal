import { required } from '../config/env.js';
import { confirmed } from '../config/maintenance.js';
import { cloneRepository } from '../repositories/cloneRepository.js';
import { planClone, applyClone } from '../services/maintenance/cloneService.js';
import { runIfMain, execute } from './runner.js';

await runIfMain(import.meta.url, (env, args) => {
  const source = required(env, 'SOURCE_DB_NAME');
  const target = required(env, 'TARGET_DB_NAME');
  const collections = required(env, 'CLONE_COLLECTIONS').split(',').map(name => name.trim());
  const apply = confirmed(args, target);
  const settings = { uri: required(env, 'MONGODB_URI'), dbName: source };
  return execute(async connection => {
    const repository = cloneRepository(connection.connection.getClient());
    const plan = await planClone(repository, { source, target, collections });
    return apply ? applyClone(repository, plan, target) : { preview: true, ...plan };
  }, settings);
});

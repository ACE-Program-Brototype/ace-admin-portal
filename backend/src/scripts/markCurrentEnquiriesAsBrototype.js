import { confirmed } from '../config/maintenance.js';
import { required } from '../config/env.js';
import { maintenanceRepository } from '../repositories/maintenanceRepository.js';
import { markCurrentEnquiriesAsBrototype } from '../services/maintenance/categories.js';
import { runIfMain, withDatabase } from './runner.js';

await runIfMain(import.meta.url, (env, args) => {
  const apply = confirmed(args, required(env, 'MONGODB_DB_NAME'));
  return withDatabase(env, () => markCurrentEnquiriesAsBrototype(maintenanceRepository, apply));
});

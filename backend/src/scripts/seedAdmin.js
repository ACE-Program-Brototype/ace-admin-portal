import { rootSettings } from '../config/maintenance.js';
import { adminRepository } from '../repositories/adminRepository.js';
import { ensureRootAdmin } from '../services/maintenance/seedService.js';
import { runIfMain, withDatabase } from './runner.js';

await runIfMain(import.meta.url, env => {
  const root = rootSettings(env);
  return withDatabase(env, () => ensureRootAdmin(adminRepository, root));
});

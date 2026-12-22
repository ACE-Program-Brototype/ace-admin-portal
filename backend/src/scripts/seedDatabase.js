import { seedSettings } from '../config/maintenance.js';
import { adminRepository as admins } from '../repositories/adminRepository.js';
import { contactRepository as contacts } from '../repositories/contactRepository.js';
import { maintenanceRepository as maintenance } from '../repositories/maintenanceRepository.js';
import { seedDatabase } from '../services/maintenance/seedService.js';
import { runIfMain, withDatabase } from './runner.js';

await runIfMain(import.meta.url, (env, args) => {
  const settings = seedSettings(env, args);
  return withDatabase(env, () => seedDatabase({ admins, contacts, maintenance }, settings));
});

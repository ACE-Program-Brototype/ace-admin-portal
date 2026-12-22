import { contactRepository } from '../repositories/contactRepository.js';
import { googleSheetsClient } from '../providers/googleSheetsClient.js';
import { importFromGoogleSheet } from '../services/maintenance/sheetImportService.js';
import { runIfMain, withDatabase } from './runner.js';

await runIfMain(import.meta.url, env =>
  withDatabase(env, () => importFromGoogleSheet(contactRepository, googleSheetsClient(env))));

import { logger } from '../utils/logger.js';

export function createSheetSyncService(contacts, client, clock = () => new Date()) {
  async function syncToGoogleSheets(submission) {
    const started = Date.now();
    let result;
    try {
      const response = await client.appendSubmission(submission);
      result = { success: true, response };
    } catch {
      result = { success: false, error: 'Sheet append failed' };
    }

    // A bookkeeping failure must never trigger another append.
    try {
      if (result.success) await contacts.recordSyncSuccess(submission._id, clock());
      else await contacts.recordSyncFailure(submission._id, result.error);
    } catch {
      logger.warn('Sheet sync bookkeeping failed');
      result.bookkeepingFailed = true;
    }
    logger.debug('Sheet sync finished', { durationMs: Date.now() - started });
    return result;
  }
  return { syncToGoogleSheets };
}

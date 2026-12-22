import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB, getDatabaseName } from '../config/db.js';
import { ContactSubmission } from '../models/ContactSubmission.js';
import { CALL_STATUSES, DEFAULT_CALL_STATUS } from '../utils/callStatus.js';
import { logger } from '../utils/logger.js';

// Use the collection directly so defaults cannot hide missing fields and
// the backfill never changes an enquiry's updatedAt timestamp.
export const backfillEnquiryCallStatus = async (collection, { dryRun = false } = {}) => {
  const missing = { callStatus: null }; // MongoDB matches both null and absent fields.
  const [total, pending, invalid] = await Promise.all([
    collection.countDocuments(),
    collection.countDocuments(missing),
    collection.countDocuments({ callStatus: { $nin: [...CALL_STATUSES, null] } })
  ]);

  if (dryRun || pending === 0) {
    return { total, pending, invalid, modified: 0, remaining: pending };
  }

  // Recheck the condition at write time to preserve concurrent admin updates.
  const result = await collection.updateMany(missing, { $set: { callStatus: DEFAULT_CALL_STATUS } });
  const remaining = await collection.countDocuments(missing);
  return { total, pending, invalid, modified: result.modifiedCount, remaining };
};

const run = async () => {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--dry-run')) {
    throw new Error('Usage: npm run migrate:call-status [-- --dry-run]');
  }
  const dryRun = args.includes('--dry-run');
  dotenv.config();
  mongoose.set('autoCreate', false);
  mongoose.set('autoIndex', false);

  try {
    const expectedDbName = getDatabaseName();
    const db = await connectDB();
    if (!db || db.connection.name !== expectedDbName) {
      throw new Error(`Expected a connection to the ${expectedDbName} database`);
    }

    const summary = await backfillEnquiryCallStatus(ContactSubmission.collection, { dryRun });
    logger.info(`[Call status] ${dryRun ? 'Dry run' : 'Backfill'}`, summary);
    if (summary.invalid > 0) {
      logger.warn('[Call status] Unexpected values were left unchanged for manual review');
    }
    if (!dryRun && summary.remaining > 0) {
      throw new Error('Some enquiries still have no call status. Rerun the migration.');
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((error) => {
    logger.error(`[Call status] ${error.message}`);
    process.exitCode = 1;
  });
}

import { ContactSubmission } from '../models/ContactSubmission.js';

const other = { isBrototypeStudent: { $ne: 'yes' } };

export const maintenanceRepository = {
  async categories() {
    const [total, remaining] = await Promise.all([
      ContactSubmission.countDocuments(), ContactSubmission.countDocuments(other)
    ]);
    return { total, remaining, brototype: total - remaining };
  },
  async markBrototype() {
    const result = await ContactSubmission.updateMany(other, { $set: { isBrototypeStudent: 'yes' } });
    return result.modifiedCount;
  },
  async clearContacts() {
    await ContactSubmission.deleteMany({});
  },
  async summarizeSeed() {
    const [total, brototype, general, synced, pending, failed] = await Promise.all([
      ContactSubmission.countDocuments(),
      ...['yes', 'no'].map(isBrototypeStudent => ContactSubmission.countDocuments({ isBrototypeStudent })),
      ...['synced', 'pending', 'failed'].map(sheetSyncStatus => ContactSubmission.countDocuments({ sheetSyncStatus }))
    ]);
    return { total, brototype, general, synced, pending, failed };
  }
};

import { ContactSubmission } from '../models/ContactSubmission.js';

function buildFilter({ status, sheetSyncStatus, isBrototypeStudent, domain, range, search }) {
  const filter = {};
  if (status) filter.status = status;
  if (sheetSyncStatus) filter.sheetSyncStatus = sheetSyncStatus;
  if (isBrototypeStudent) filter.isBrototypeStudent = isBrototypeStudent;
  if (domain !== undefined) filter.domain = domain;
  if (range) {
    filter.createdAt = {};
    if (range.from) filter.createdAt.$gte = range.from;
    if (range.until) filter.createdAt.$lt = range.until;
  }
  if (search) {
    const pattern = new RegExp(search, 'i');
    filter.$or = ['name', 'email', 'phone', 'batchNumber', 'domain'].map(key => ({ [key]: pattern }));
  }
  return filter;
}

export const contactRepository = {
  async findImportedMatch({ email, phone, message }) {
    return Boolean(await ContactSubmission.exists({ email, phone, message }));
  },
  async createImported(fields) {
    await ContactSubmission.create(fields);
  },
  async findDuplicate(email, phone) {
    return Boolean(await ContactSubmission.exists({ $or: [{ email }, { phone }] }));
  },
  async createSubmission(fields) {
    return (await ContactSubmission.create(fields)).toObject();
  },
  async findById(id) {
    return (await ContactSubmission.findById(id))?.toObject();
  },
  async listPage(criteria) {
    const { page, limit, sort } = criteria;
    // Use the same filter for totals and statistics before paginating the records.
    const query = buildFilter(criteria);
    const [total, submissions, groupedStats] = await Promise.all([
      ContactSubmission.countDocuments(query),
      ContactSubmission.find(query).sort(sort).skip((page - 1) * limit).limit(limit),
      ContactSubmission.aggregate([
        { $match: query },
        {
          $group: {
            _id: {
              status: { $ifNull: ['$status', 'ENQUIRED'] },
              isBrototypeStudent: '$isBrototypeStudent'
            },
            count: { $sum: 1 }
          }
        }
      ])
    ]);
    return { total, submissions: submissions.map(row => row.toObject()), groupedStats };
  },
  async prepareLifecycleEdit(id) {
    const document = await ContactSubmission.findById(id);
    if (!document) return null;
    return {
      row: document.toObject(),
      async commitLifecycle(fields, additions) {
        document.set(fields);
        document.statusHistory ??= [];
        document.statusHistory.push(...additions);
        document.markModified('statusHistory');
        return (await document.save()).toObject();
      }
    };
  },
  async recordSyncSuccess(id, at) {
    return recordSync(id, { sheetSyncStatus: 'synced', sheetSyncedAt: at, sheetSyncError: null });
  },
  async recordSyncFailure(id, reason) {
    return recordSync(id, { sheetSyncStatus: 'failed', sheetSyncError: reason.slice(0, 200) });
  }
};

async function recordSync(id, fields) {
  const result = await ContactSubmission.updateOne({ _id: id }, {
    $set: fields, $inc: { sheetSyncAttempts: 1 }
  });
  if (!result.matchedCount) throw new Error('Missing submission');
}

import { HttpError, assertId } from '../utils/http.js';
import { parseContactList } from '../validators/contact.js';
import { formatSubmission } from '../presenters/contact.js';
import { ENQUIRY_STATUSES } from '../policies/enquiry.js';

export function createContactService(contacts) {
  async function submitContact(fields) {
    if (await contacts.findDuplicate(fields.email, fields.phone)) return { duplicate: true };
    const { _id, name, email, isBrototypeStudent, domain, createdAt } = await contacts.createSubmission(fields);
    return { data: { id: _id, name, email, isBrototypeStudent, domain: domain || undefined, createdAt } };
  }

  async function listContacts(query) {
    const criteria = parseContactList(query);
    const { total, submissions, groupedStats } = await contacts.listPage(criteria);
    const byStatus = ENQUIRY_STATUSES.reduce((acc, statusKey) => {
      acc[statusKey] = 0;
      return acc;
    }, {});
    let brototype = 0;
    let general = 0;

    for (const row of groupedStats) {
      const rowStatus = row._id?.status || 'ENQUIRED';
      if (Object.prototype.hasOwnProperty.call(byStatus, rowStatus)) {
        byStatus[rowStatus] += row.count;
      }
      if (row._id?.isBrototypeStudent === 'yes') {
        brototype += row.count;
      } else {
        general += row.count;
      }
    }
    const data = submissions.map(formatSubmission);
    return { count: data.length, total, page: criteria.page, pages: Math.ceil(total / criteria.limit) || 1,
      stats: { total, brototype, general, byStatus }, data };
  }

  async function getContact(id) {
    assertId(id, 'Invalid submission ID format');
    const submission = await contacts.findById(id);
    if (!submission) throw new HttpError(404, 'Contact submission not found');
    return formatSubmission(submission);
  }

  return { submitContact, listContacts, getContact };
}

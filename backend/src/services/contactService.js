import { HttpError, assertId } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { parseContactList } from '../validators/contact.js';
import { formatSubmission, initialHistoryEntry } from '../presenters/contact.js';
import { summarizeContactStats } from '../policies/contactStats.js';
import {
  parseLifecycleRequest, assertTransition, normalizeEvaluation, buildLifecycleChange, buildHistoryEntry
} from '../policies/lifecycle.js';

export function createContactService(contacts, clock = () => new Date()) {
  async function submitContact(fields) {
    if (await contacts.findDuplicate(fields.email, fields.phone)) return { duplicate: true };
    const { _id, name, email, isBrototypeStudent, domain, createdAt } = await contacts.createSubmission(fields);
    return { data: { id: _id, name, email, isBrototypeStudent, domain: domain || undefined, createdAt } };
  }

  async function listContacts(query) {
    const criteria = parseContactList(query);
    const { total, submissions, groupedStats } = await contacts.listPage(criteria);
    const stats = summarizeContactStats(total, groupedStats);
    const data = submissions.map(formatSubmission);
    return { count: data.length, total, page: criteria.page, pages: Math.ceil(total / criteria.limit) || 1,
      stats, data };
  }

  async function getContact(id) {
    assertId(id, 'Invalid submission ID format');
    const submission = await contacts.findById(id);
    if (!submission) throw new HttpError(HTTP_STATUS.NOT_FOUND, 'Contact submission not found');
    return formatSubmission(submission);
  }

  async function updateLifecycle(id, body = {}, query = {}, actor) {
    assertId(id, 'Invalid submission ID format');
    const command = parseLifecycleRequest(body, query);
    const edit = await contacts.prepareLifecycleEdit(id);
    if (!edit) throw new HttpError(HTTP_STATUS.NOT_FOUND, 'Contact enquiry not found');
    const { row } = edit;
    const previous = row.status || 'ENQUIRED';
    assertTransition(previous, command.status, command.override);
    const evaluation = normalizeEvaluation(command);
    const fields = buildLifecycleChange(row, evaluation);
    const additions = [];
    if (!row.statusHistory?.length) additions.push(initialHistoryEntry(row, row.createdAt || clock()));
    additions.push(buildHistoryEntry(previous, evaluation, actor, clock()));
    return formatSubmission(await edit.commitLifecycle(fields, additions));
  }

  return { submitContact, listContacts, getContact, updateLifecycle };
}

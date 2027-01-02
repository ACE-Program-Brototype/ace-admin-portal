import { ENQUIRY_STATUSES, VALID_STATUS_TRANSITIONS } from './enquiry.js';
import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function parseLifecycleRequest(body, query) {
  const status = typeof body.status === 'string' ? body.status.toUpperCase() : '';
  if (!ENQUIRY_STATUSES.includes(status)) {
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invalid status. Allowed values are: ' + ENQUIRY_STATUSES.join(', '));
  }
  const override = body.adminOverride === true || query.override === 'true';
  return { status, override, scheduledAt: body.scheduledAt, meetLink: body.meetLink,
    feedback: body.feedback, notes: body.notes };
}

export function assertTransition(current, target, override) {
  const allowed = VALID_STATUS_TRANSITIONS[current] || [];
  if (current === target || override || allowed.includes(target)) return;
  const options = allowed.length ? allowed.join(', ') : 'None (Terminal status)';
  throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invalid status transition from "' + current + '" to "' + target +
    '". Allowed transitions from "' + current + '" are: ' + options);
}

export function normalizeEvaluation({ status, scheduledAt, meetLink, feedback, notes }) {
  let date = null;
  if (status === 'SCHEDULED') {
    if (!scheduledAt) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Date and time are required when scheduling an enquiry');
    date = new Date(scheduledAt);
    if (Number.isNaN(date.getTime())) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Please provide a valid date and time for scheduling');
  }
  const decision = status === 'SELECTED' || status === 'REJECTED';
  if (decision && (typeof feedback !== 'string' || !feedback.trim())) {
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Feedback is required when marking an enquiry as ' + status);
  }
  return {
    status, scheduledAt: date, meetLink: meetLink === undefined ? undefined : (meetLink || '').trim(),
    feedback: decision ? feedback.trim() : '', notes: (notes || '').trim()
  };
}

export function buildLifecycleChange(row, evaluation) {
  const { status, scheduledAt, meetLink, feedback, notes } = evaluation;
  const current = row.status || 'ENQUIRED';
  const changed = status !== current;
  const rescheduled = status === 'SCHEDULED' && (!row.scheduledAt ||
    scheduledAt.getTime() !== new Date(row.scheduledAt).getTime() ||
    (meetLink !== undefined && meetLink !== (row.meetLink || '')));
  if (!changed && !rescheduled && !(feedback && feedback !== row.feedback) && !notes) {
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Enquiry is already in "' + current + '" status with no new evaluation changes');
  }
  const fields = { status };
  if (status === 'SCHEDULED') {
    fields.scheduledAt = scheduledAt;
    if (meetLink !== undefined) fields.meetLink = meetLink;
  }
  // Preserve selection feedback through onboarding.
  if (feedback) fields.feedback = feedback;
  else if (changed && status !== 'ONBOARDED') fields.feedback = '';
  return fields;
}

export function buildHistoryEntry(previousStatus, evaluation, actor, changedAt) {
  return {
    ...evaluation, previousStatus, meetLink: evaluation.meetLink || '', changedAt,
    changedBy: actor._id || actor.id || null,
    changedByName: actor.name || actor.email || 'Admin',
    changedByEmail: actor.email || ''
  };
}

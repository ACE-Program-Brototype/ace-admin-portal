import { ENQUIRY_STATUSES } from './enquiry.js';

function initialStatusCounts() {
  return Object.fromEntries(ENQUIRY_STATUSES.map(status => [status, 0]));
}

export function summarizeContactStats(total, groups) {
  const byStatus = initialStatusCounts();
  let brototype = 0;
  let general = 0;
  for (const { _id, count } of groups) {
    const status = _id?.status || 'ENQUIRED';
    if (Object.hasOwn(byStatus, status)) byStatus[status] += count;
    if (_id?.isBrototypeStudent === 'yes') brototype += count;
    else general += count;
  }
  return { total, brototype, general, byStatus };
}

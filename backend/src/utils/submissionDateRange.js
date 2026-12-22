const DAY = 86400000;
const IST_OFFSET = 330 * 60000;

// Date-only inputs are calendar days. ISO timestamps identify the IST day containing the instant.
function midnight(value) {
  if (typeof value !== 'string') return NaN;
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000')) return NaN;
  const utc = Date.parse(day);
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0, 10) !== day) return NaN;
  if (value === day) return utc - IST_OFFSET;
  if (!/^T\d\d:\d\d/.test(value.slice(10))) return NaN;
  const instant = Date.parse(/(Z|[+-]\d\d:?\d\d)$/i.test(value) ? value : value + '+05:30');
  return Math.floor((instant + IST_OFFSET) / DAY) * DAY - IST_OFFSET;
}

export function submissionDateRange(startDate, endDate) {
  const start = startDate ? midnight(startDate) : undefined;
  const end = endDate ? midnight(endDate) : undefined;
  if (Number.isNaN(start) || Number.isNaN(end) || start > end) return null;

  const range = {};
  if (start !== undefined) range.from = new Date(start);
  if (end !== undefined) range.until = new Date(end + DAY);
  return range;
}

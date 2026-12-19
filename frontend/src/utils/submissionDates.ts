import type { SubmissionDates } from '../types';

export const emptyDates: SubmissionDates = {
  mode: 'calendar', year: '', month: '', startDate: '', endDate: ''
};

export const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const istYear = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric' });

export function yearOptions(search: string, now = new Date()) {
  const year = Number(istYear.format(now));
  const recent = Array.from({ length: 5 }, (_, index) => String(year - index));
  if (!search) return ['All years', ...recent];
  const matches = recent.filter(option => option.startsWith(search));
  if (/^(?!0000)\d{4}$/.test(search) && !matches.length) matches.push(search);
  return [...matches, 'All years'];
}

export function monthOptions(search: string) {
  const prefix = search.trim().toLowerCase();
  const matches = (month: string) => month.toLowerCase().startsWith(prefix);
  return prefix
    ? [...months.filter(matches), ...months.filter(month => !matches(month)), 'All months']
    : ['All months', ...months];
}

export function dateError({ mode, year, month, startDate, endDate }: SubmissionDates) {
  if (mode === 'range') {
    if ([startDate, endDate].some(value => value && !/^\d{4}-\d{2}-\d{2}$/.test(value))) {
      return 'Enter a date with a four-digit year.';
    }
    if (endDate && startDate > endDate) return 'From must be on or before To.';
  } else {
    if ((year || month) && !/^(?!0000)\d{4}$/.test(year)) return 'Enter a four-digit year (0001–9999).';
    if (month && !months.includes(month)) return 'Choose a month from the list.';
  }
}

export function dateBounds({ mode, year, month, startDate, endDate }: SubmissionDates) {
  if (mode === 'range') return { startDate, endDate };
  if (!year) return { startDate: '', endDate: '' };
  if (!month) return { startDate: year + '-01-01', endDate: year + '-12-31' };

  const prefix = year + '-' + String(months.indexOf(month) + 1).padStart(2, '0');
  const last = new Date(prefix + '-01T00:00:00Z');
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return { startDate: prefix + '-01', endDate: last.toISOString().slice(0, 10) };
}

const submissionTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit'
});

export function formatSubmissionTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : submissionTime.format(date) + ' IST';
}

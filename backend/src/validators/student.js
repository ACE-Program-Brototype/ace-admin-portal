import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

const limits = {
  aceId: 6, name: 120, batch: 40, stack: 100, email: 254,
  github: 2048, linkedin: 2048
};
const optional = new Set(['email', 'github', 'linkedin']);

export function parseStudentList(query) {
  const { search = '', incomplete = 'false', page = '1', limit = '20' } = query;
  if (typeof search !== 'string' || search.length > 100 ||
      !['true', 'false'].includes(incomplete) ||
      ![page, limit].every(v => typeof v === 'string' && /^[1-9]\d{0,6}$/.test(v)) ||
      Number(limit) > 100) {
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invalid student filters or pagination.');
  }
  return { search, incomplete: incomplete === 'true', page: Number(page), limit: Number(limit) };
}

export function parseStudentFields(body, file) {
  const fields = Object.entries(body ?? {});
  if (!fields.length && !file) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Enter student details.');
  const changes = {};
  for (const [key, value] of fields) {
    if (!Object.hasOwn(limits, key) || typeof value !== 'string' || value.trim().length > limits[key]) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invalid student field or length.');
    }
    const text = value.trim();
    if (!text && !optional.has(key)) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Required fields cannot be empty.');
    changes[key] = text || undefined;
  }
  return changes;
}

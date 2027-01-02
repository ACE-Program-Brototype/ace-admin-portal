import { HttpError, assertId } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { StudentWriteError } from '../utils/studentWriteError.js';
import { parseStudentList, parseStudentFields } from '../validators/student.js';
import { logger } from '../utils/logger.js';

export function createStudentService(students, photos) {
  async function listStudents(query) {
    const criteria = parseStudentList(query);
    const total = await students.countMatching(criteria);
    const pages = Math.ceil(total / criteria.limit);
    const page = Math.min(criteria.page, pages || 1);
    const data = await students.findPage(criteria, (page - 1) * criteria.limit);
    return { data, total, pages, page };
  }

  async function persistStudent(id, body, file) {
    if (id) assertId(id, 'Invalid student identifier.');
    const fields = parseStudentFields(body, file);
    const edit = id ? await students.prepareUpdate(id, fields) : students.prepareCreate(fields);
    if (!edit) throw new HttpError(HTTP_STATUS.NOT_FOUND, 'Student not found.');
    let uploaded;
    try {
      if (file) {
        await edit.validate();
        if (!photos.configured()) throw new HttpError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Photo uploads are not configured yet.');
        try {
          uploaded = await photos.upload(file);
        } catch {
          throw new HttpError(HTTP_STATUS.BAD_GATEWAY, 'Photo upload failed. Please try again.');
        }
      }
      return await edit.commit(uploaded);
    } catch (error) {
      // A timed-out write may have committed. Only discard after a definite rejection.
      if (!(error instanceof StudentWriteError)) throw error;
      if (uploaded) {
        try {
          await photos.discard(uploaded.photoPublicId);
        } catch {
          logger.warn('Student photo cleanup failed');
        }
      }
      if (error.duplicate) {
        if (error.field !== 'aceId') throw error.cause;
        throw new HttpError(HTTP_STATUS.CONFLICT, 'This ACE ID is already assigned.');
      }
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, error.field === 'aceId'
        ? 'Enter an ACE ID from ACE100 to ACE999.' : 'Invalid or missing ' + error.field + '.');
    }
  }

  return { listStudents, persistStudent };
}

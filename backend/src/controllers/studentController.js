import { Student } from '../models/Student.js';
import { uploadStudentPhoto, discardStudentPhoto, hasCloudinaryConfig } from '../services/studentPhotos.js';
import { logger } from '../utils/logger.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

const limits = {
  aceId: 6, name: 120, batch: 40, stack: 100, email: 254,
  github: 2048, linkedin: 2048
};
const optional = new Set(['email', 'github', 'linkedin']);

function invalid(res, message) {
  return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message });
}

export async function listStudents(req, res, next) {
  const { search = '', incomplete = 'false', page = '1', limit = '20' } = req.query;
  if (typeof search !== 'string' || search.length > 100 ||
      !['true', 'false'].includes(incomplete) ||
      ![page, limit].every(v => typeof v === 'string' && /^[1-9]\d{0,6}$/.test(v)) ||
      Number(limit) > 100) {
    return invalid(res, 'Invalid student filters or pagination.');
  }

  const filter = {};
  if (incomplete === 'true') filter.aceId = null;
  if (search.trim()) {
    const pattern = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = ['name', 'aceId', 'batch', 'stack', 'email'].map(key => ({ [key]: pattern }));
  }

  try {
    const total = await Student.countDocuments(filter);
    const pages = Math.ceil(total / Number(limit));
    const current = Math.min(Number(page), pages || 1);
    const data = await Student.find(filter)
      .select('aceId name batch stack email github linkedin photoUrl createdAt updatedAt')
      .sort({ createdAt: -1, _id: -1 }).skip((current - 1) * Number(limit)).limit(Number(limit));
    res.json({ success: true, data, total, pages, page: current });
  } catch (error) {
    next(error);
  }
}

export async function saveStudent(req, res, next) {
  const { id } = req.params;
  if (id && !/^[a-f\d]{24}$/i.test(id)) return invalid(res, 'Invalid student identifier.');
  const fields = Object.entries(req.body ?? {});
  if (!fields.length && !req.file) return invalid(res, 'Enter student details.');
  const changes = {};
  for (const [key, value] of fields) {
    if (!Object.hasOwn(limits, key) || typeof value !== 'string' || value.trim().length > limits[key]) {
      return invalid(res, 'Invalid student field or length.');
    }
    const text = value.trim();
    if (!text && !optional.has(key)) return invalid(res, 'Required fields cannot be empty.');
    changes[key] = text || undefined;
  }

  let uploaded;
  try {
    const student = id ? await Student.findById(id) : new Student();
    if (!student) return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: 'Student not found.' });
    student.set(changes);
    if (req.file) {
      await student.validate();
      if (!hasCloudinaryConfig()) {
        return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({ success: false, message: 'Photo uploads are not configured yet.' });
      }
      try {
        uploaded = await uploadStudentPhoto(req.file);
      } catch {
        return res.status(HTTP_STATUS.BAD_GATEWAY).json({ success: false, message: 'Photo upload failed. Please try again.' });
      }
      student.set(uploaded);
    }
    await student.save();
    res.status(id ? HTTP_STATUS.OK : HTTP_STATUS.CREATED).json({ success: true, id: student.id });
  } catch (error) {
    if (uploaded && (error.code === 11000 || error.name === 'ValidationError')) {
      await discardStudentPhoto(uploaded.photoPublicId).catch(() => logger.warn('Student photo cleanup failed'));
    }
    if (error.code === 11000 && error.keyPattern?.aceId) {
      return res.status(HTTP_STATUS.CONFLICT).json({ success: false, message: 'This ACE ID is already assigned.' });
    }
    if (error.name === 'ValidationError') {
      const field = Object.keys(error.errors)[0];
      return invalid(res, field === 'aceId' ? 'Enter an ACE ID from ACE100 to ACE999.' : 'Invalid or missing ' + field + '.');
    }
    next(error);
  }
}

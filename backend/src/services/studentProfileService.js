import { findStudentById } from '../repositories/studentRepository.js';
import { uploadStudentPhoto, discardStudentPhoto, hasCloudinaryConfig } from './studentPhotos.js';
import { createError } from '../utils/createError.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';
import { ROLES } from '../constants/roles.js';
import { logger } from '../utils/logger.js';

const formatStudentProfile = (student) => ({
  id: student._id,
  aceId: student.aceId,
  name: student.name,
  batch: student.batch,
  stack: student.stack,
  email: student.email,
  github: student.github,
  linkedin: student.linkedin,
  photoUrl: student.photoUrl,
  role: ROLES.STUDENT
});

export const getStudentProfileService = async (studentId) => {
  const student = await findStudentById(studentId);
  if (!student) {
    throw createError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);
  }

  return formatStudentProfile(student);
};

export const updateStudentProfileService = async ({ studentId, updates, file }) => {
  const hasFieldUpdates = Object.keys(updates).length > 0;
  if (!hasFieldUpdates && !file) {
    throw createError(HTTP_STATUS.BAD_REQUEST, MESSAGES.STUDENT.PROFILE_UPDATE_EMPTY);
  }

  const student = await findStudentById(studentId);
  if (!student) {
    throw createError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);
  }

  student.set(updates);

  let uploaded;
  if (file) {
    await student.validate();
    if (!hasCloudinaryConfig()) {
      throw createError(HTTP_STATUS.SERVICE_UNAVAILABLE, MESSAGES.STUDENT.PHOTO_NOT_CONFIGURED);
    }
    try {
      uploaded = await uploadStudentPhoto(file);
    } catch {
      throw createError(HTTP_STATUS.BAD_GATEWAY, MESSAGES.STUDENT.PHOTO_UPLOAD_FAILED);
    }
    student.set(uploaded);
  }

  try {
    await student.save();
  } catch (error) {
    if (uploaded) {
      await discardStudentPhoto(uploaded.photoPublicId).catch(() =>
        logger.warn('Student photo cleanup failed')
      );
    }
    throw error;
  }

  return formatStudentProfile(student);
};

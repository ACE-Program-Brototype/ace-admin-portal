import { findStudentById } from '../repositories/studentRepository.js';
import {
  uploadStudentPhoto,
  discardStudentPhoto,
  uploadStudentResume,
  discardStudentResume,
  hasCloudinaryConfig
} from './studentPhotos.js';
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
  resumeUrl: student.resumeUrl,
  role: ROLES.STUDENT
});

const cleanupUploads = async ({ photoPublicId, resumePublicId }) => {
  if (photoPublicId) {
    await discardStudentPhoto(photoPublicId).catch(() =>
      logger.warn('Student photo cleanup failed')
    );
  }
  if (resumePublicId) {
    await discardStudentResume(resumePublicId).catch(() =>
      logger.warn('Student resume cleanup failed')
    );
  }
};

export const getStudentProfileService = async (studentId) => {
  const student = await findStudentById(studentId);
  if (!student) {
    throw createError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);
  }

  return formatStudentProfile(student);
};

export const updateStudentProfileService = async ({ studentId, updates, files = {} }) => {
  const photoFile = files.photo;
  const resumeFile = files.resume;
  const hasFieldUpdates = Object.keys(updates).length > 0;

  if (!hasFieldUpdates && !photoFile && !resumeFile) {
    throw createError(HTTP_STATUS.BAD_REQUEST, MESSAGES.STUDENT.PROFILE_UPDATE_EMPTY);
  }

  const student = await findStudentById(studentId);
  if (!student) {
    throw createError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);
  }

  const previousPhotoPublicId = photoFile ? student.photoPublicId : undefined;
  const previousResumePublicId = resumeFile ? student.resumePublicId : undefined;

  student.set(updates);

  const uploaded = {};
  if (photoFile || resumeFile) {
    await student.validate();
    if (!hasCloudinaryConfig()) {
      const msg = photoFile
        ? MESSAGES.STUDENT.PHOTO_NOT_CONFIGURED
        : MESSAGES.STUDENT.RESUME_NOT_CONFIGURED;
      throw createError(HTTP_STATUS.SERVICE_UNAVAILABLE, msg);
    }

    if (photoFile) {
      try {
        const photoResult = await uploadStudentPhoto(photoFile);
        uploaded.photoPublicId = photoResult.photoPublicId;
        student.set(photoResult);
      } catch {
        throw createError(HTTP_STATUS.BAD_GATEWAY, MESSAGES.STUDENT.PHOTO_UPLOAD_FAILED);
      }
    }

    if (resumeFile) {
      try {
        const resumeResult = await uploadStudentResume(resumeFile);
        uploaded.resumePublicId = resumeResult.resumePublicId;
        student.set(resumeResult);
      } catch {
        await cleanupUploads(uploaded);
        throw createError(HTTP_STATUS.BAD_GATEWAY, MESSAGES.STUDENT.RESUME_UPLOAD_FAILED);
      }
    }
  }

  try {
    await student.save();
  } catch (error) {
    await cleanupUploads(uploaded);
    throw error;
  }

  await cleanupUploads({
    photoPublicId: previousPhotoPublicId,
    resumePublicId: previousResumePublicId
  });

  return formatStudentProfile(student);
};

export const deleteStudentResumeService = async (studentId) => {
  const student = await findStudentById(studentId);
  if (!student) {
    throw createError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);
  }

  if (!student.resumeUrl && !student.resumePublicId) {
    throw createError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.RESUME_NOT_FOUND);
  }

  const previousResumePublicId = student.resumePublicId;
  student.set({ resumeUrl: undefined, resumePublicId: undefined });
  await student.save();

  if (previousResumePublicId && hasCloudinaryConfig()) {
    await cleanupUploads({ resumePublicId: previousResumePublicId });
  }

  return formatStudentProfile(student);
};

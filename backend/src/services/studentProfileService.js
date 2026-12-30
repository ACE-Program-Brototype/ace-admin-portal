import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';
import { ROLES } from '../constants/roles.js';
import { logger } from '../utils/logger.js';

function formatStudentProfile(student) {
  return {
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
  };
}

export function createStudentProfileService(students, photos) {
  async function cleanupUploads({ photoPublicId, resumePublicId }) {
    if (photoPublicId) {
      await photos.discard(photoPublicId).catch(() => logger.warn('Student photo cleanup failed'));
    }
    if (resumePublicId) {
      await photos.discardResume(resumePublicId).catch(() => logger.warn('Student resume cleanup failed'));
    }
  }

  return {
    async getProfile(studentId) {
      const student = await students.findById(studentId);
      if (!student) throw new HttpError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);
      return formatStudentProfile(student);
    },

    async updateProfile({ studentId, updates, files = {} }) {
      const photoFile = files.photo;
      const resumeFile = files.resume;
      if (!Object.keys(updates).length && !photoFile && !resumeFile) {
        throw new HttpError(HTTP_STATUS.BAD_REQUEST, MESSAGES.STUDENT.PROFILE_UPDATE_EMPTY);
      }

      const edit = await students.prepareProfileUpdate(studentId, updates);
      if (!edit) throw new HttpError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);

      const uploaded = {};
      const uploadedFields = {};
      if (photoFile || resumeFile) {
        await edit.validate();
        if (!photos.configured()) {
          const message = photoFile
            ? MESSAGES.STUDENT.PHOTO_NOT_CONFIGURED
            : MESSAGES.STUDENT.RESUME_NOT_CONFIGURED;
          throw new HttpError(HTTP_STATUS.SERVICE_UNAVAILABLE, message);
        }

        if (photoFile) {
          try {
            const photoResult = await photos.upload(photoFile);
            uploaded.photoPublicId = photoResult.photoPublicId;
            Object.assign(uploadedFields, photoResult);
          } catch {
            throw new HttpError(HTTP_STATUS.BAD_GATEWAY, MESSAGES.STUDENT.PHOTO_UPLOAD_FAILED);
          }
        }

        if (resumeFile) {
          try {
            const resumeResult = await photos.uploadResume(resumeFile);
            uploaded.resumePublicId = resumeResult.resumePublicId;
            Object.assign(uploadedFields, resumeResult);
          } catch {
            await cleanupUploads(uploaded);
            throw new HttpError(HTTP_STATUS.BAD_GATEWAY, MESSAGES.STUDENT.RESUME_UPLOAD_FAILED);
          }
        }
      }

      let saved;
      try {
        saved = await edit.commit(Object.keys(uploadedFields).length ? uploadedFields : undefined);
      } catch (error) {
        await cleanupUploads(uploaded);
        throw error;
      }

      await cleanupUploads({
        photoPublicId: photoFile ? edit.previousPhotoPublicId : undefined,
        resumePublicId: resumeFile ? edit.previousResumePublicId : undefined
      });

      return formatStudentProfile(saved);
    },

    async deleteResume(studentId) {
      const edit = await students.prepareResumeDelete(studentId);
      if (!edit) throw new HttpError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.PROFILE_NOT_FOUND);
      if (!edit.resumeUrl && !edit.resumePublicId) {
        throw new HttpError(HTTP_STATUS.NOT_FOUND, MESSAGES.STUDENT.RESUME_NOT_FOUND);
      }

      const saved = await edit.commit();
      if (edit.resumePublicId && photos.configured()) {
        await cleanupUploads({ resumePublicId: edit.resumePublicId });
      }
      return formatStudentProfile(saved);
    }
  };
}

import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';

export function studentProfileController(service) {
  return {
    async getStudentProfile(req, res) {
      const data = await service.getProfile(req.student.id);
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: MESSAGES.STUDENT.PROFILE_FETCH_SUCCESS,
        data
      });
    },
    async updateStudentProfile(req, res) {
      const data = await service.updateProfile({
        studentId: req.student.id,
        updates: req.body ?? {},
        files: {
          photo: req.files?.photo?.[0],
          resume: req.files?.resume?.[0]
        }
      });
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: MESSAGES.STUDENT.PROFILE_UPDATE_SUCCESS,
        data
      });
    },
    async deleteStudentResume(req, res) {
      const data = await service.deleteResume(req.student.id);
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: MESSAGES.STUDENT.RESUME_DELETE_SUCCESS,
        data
      });
    }
  };
}

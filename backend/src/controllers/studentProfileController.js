import {
  getStudentProfileService,
  updateStudentProfileService,
  deleteStudentResumeService
} from '../services/studentProfileService.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { MESSAGES } from '../constants/messages.js';

// @desc    Get logged-in student's profile
// @route   GET /api/students/profile
// @access  Private (Student)
export const getStudentProfile = async (req, res, next) => {
  try {
    const data = await getStudentProfileService(req.student.id);
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.STUDENT.PROFILE_FETCH_SUCCESS,
      data
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    return next(error);
  }
};

// @desc    Update logged-in student's editable profile fields (github, linkedin, photo, resume)
// @route   PATCH /api/students/profile
// @access  Private (Student)
export const updateStudentProfile = async (req, res, next) => {
  try {
    const data = await updateStudentProfileService({
      studentId: req.student.id,
      updates: req.body ?? {},
      files: {
        photo: req.files?.photo?.[0],
        resume: req.files?.resume?.[0]
      }
    });
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.STUDENT.PROFILE_UPDATE_SUCCESS,
      data
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    return next(error);
  }
};

// @desc    Delete logged-in student's uploaded resume
// @route   DELETE /api/students/profile/resume
// @access  Private (Student)
export const deleteStudentResume = async (req, res, next) => {
  try {
    const data = await deleteStudentResumeService(req.student.id);
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.STUDENT.RESUME_DELETE_SUCCESS,
      data
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    return next(error);
  }
};

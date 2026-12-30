import { Router } from 'express';
import { receiveStudentPhoto, receiveStudentProfileFiles } from '../middleware/studentPhoto.js';
import { validate } from '../middleware/validate.js';
import { updateStudentProfileSchema } from '../validations/studentProfileValidation.js';
import { asyncHandler } from '../utils/http.js';

export function studentRoutes(controller, profileController, { protectAdmin, protectStudent }) {
  const router = Router();
  router.get('/profile', protectStudent, asyncHandler(profileController.getStudentProfile));
  router.patch(
    '/profile',
    protectStudent,
    receiveStudentProfileFiles,
    validate(updateStudentProfileSchema),
    asyncHandler(profileController.updateStudentProfile)
  );
  router.delete('/profile/resume', protectStudent, asyncHandler(profileController.deleteStudentResume));

  router.get('/', protectAdmin, asyncHandler(controller.listStudents));
  router.post('/', protectAdmin, receiveStudentPhoto, asyncHandler(controller.createStudent));
  router.patch('/:id', protectAdmin, receiveStudentPhoto, asyncHandler(controller.updateStudent));
  return router;
}

import { Router } from 'express';
import { receiveStudentPhoto } from '../middleware/studentPhoto.js';
import { asyncHandler } from '../utils/http.js';

export function studentRoutes(controller, protectAdmin) {
  const router = Router();
  router.get('/', protectAdmin, asyncHandler(controller.listStudents));
  router.post('/', protectAdmin, receiveStudentPhoto, asyncHandler(controller.createStudent));
  router.patch('/:id', protectAdmin, receiveStudentPhoto, asyncHandler(controller.updateStudent));
  return router;
}

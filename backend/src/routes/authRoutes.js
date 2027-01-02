import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { studentLoginSchema } from '../validations/studentAuthValidation.js';
import { asyncHandler } from '../utils/http.js';

export function authRoutes(controller, studentAuth, protectAdmin) {
  const router = Router();
  router.post('/login', asyncHandler(controller.login));
  router.post('/students/login', validate(studentLoginSchema), asyncHandler(studentAuth.loginStudent));
  router.post('/students/logout', studentAuth.logoutStudent);
  router.get('/me', protectAdmin, asyncHandler(controller.getMe));
  return router;
}

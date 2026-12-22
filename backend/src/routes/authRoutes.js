import { Router } from 'express';
import { asyncHandler } from '../utils/http.js';

export function authRoutes(controller, protectAdmin) {
  const router = Router();
  router.post('/login', asyncHandler(controller.login));
  router.get('/me', protectAdmin, asyncHandler(controller.getMe));
  return router;
}

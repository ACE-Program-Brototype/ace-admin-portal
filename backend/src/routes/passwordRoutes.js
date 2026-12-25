import { Router } from 'express';
import { asyncHandler } from '../utils/http.js';

export function passwordRoutes(controller, protectAdmin) {
  const router = Router();
  router.post('/setup', asyncHandler(controller.setup));
  router.post('/forgot/request', asyncHandler(controller.forgot));
  router.post('/forgot/verify', asyncHandler(controller.verifyForgot));
  router.post('/forgot/complete', asyncHandler(controller.completeForgot));
  router.post('/change/request', protectAdmin, asyncHandler(controller.change));
  router.post('/change/verify', protectAdmin, asyncHandler(controller.verifyChange));
  router.post('/change/complete', protectAdmin, asyncHandler(controller.completeChange));
  return router;
}

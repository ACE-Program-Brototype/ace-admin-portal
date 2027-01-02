import { Router } from 'express';
import { receiveProjectImages } from '../middleware/projectImages.js';
import { asyncHandler } from '../utils/http.js';

export function projectRoutes(controller, protectStudent) {
  const router = Router();
  router.use(protectStudent);
  router.route('/')
    .get(asyncHandler(controller.listProjects))
    .post(receiveProjectImages, asyncHandler(controller.createProject));
  router.route('/:id')
    .get(asyncHandler(controller.getProject))
    .delete(asyncHandler(controller.deleteProject));
  return router;
}

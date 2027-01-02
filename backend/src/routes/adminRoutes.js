import { Router } from 'express';
import { asyncHandler } from '../utils/http.js';

export function adminRoutes(controller, { protectAdmin, requireSuperAdmin }) {
  const router = Router();
  router.use(protectAdmin, requireSuperAdmin);
  router.route('/')
    .get(asyncHandler(controller.getAdmins))
    .post(asyncHandler(controller.createAdmin));
  router.route('/:id')
    .get(asyncHandler(controller.getAdminById))
    .put(asyncHandler(controller.updateAdmin))
    .delete(asyncHandler(controller.deleteAdmin));
  router.patch('/:id/toggle-block', asyncHandler(controller.toggleBlockAdmin));
  return router;
}

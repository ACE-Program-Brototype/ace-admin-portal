import { Router } from 'express';
import multer from 'multer';
import { validateContactForm } from '../middleware/validateContact.js';
import { asyncHandler } from '../utils/http.js';

export function contactRoutes(controller, protectAdmin) {
  const router = Router();
  router.get('/', protectAdmin, asyncHandler(controller.getContactSubmissions));
  router.get('/:id', protectAdmin, asyncHandler(controller.getContactSubmissionById));
  router.patch('/:id/status', protectAdmin, asyncHandler(controller.updateEnquiryStatus));
  router.post('/', multer().none(), validateContactForm, asyncHandler(controller.submitContactForm));
  return router;
}

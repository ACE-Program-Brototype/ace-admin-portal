import { Router } from 'express';
import multer from 'multer';
import { validateContactForm } from '../middleware/validateContact.js';
import {
  submitContactForm, getContactSubmissions, getContactSubmissionById, updateEnquiryStatus
} from '../controllers/contactController.js';

export function contactRoutes(protectAdmin) {
  const router = Router();
  router.get('/', protectAdmin, getContactSubmissions);
  router.get('/:id', protectAdmin, getContactSubmissionById);
  router.patch('/:id/status', protectAdmin, updateEnquiryStatus);
  router.post('/', multer().none(), validateContactForm, submitContactForm);
  return router;
}

import { Router } from 'express';
import contactRoutes from './contactRoutes.js';
import authRoutes from './authRoutes.js';
import adminRoutes from './adminRoutes.js';
import projectRoutes from './projectRoutes.js';
import { protectAdmin } from '../middleware/authMiddleware.js';
import { protectStudent } from '../middleware/studentAuthMiddleware.js';
import { receiveStudentPhoto, receiveStudentProfileFiles } from '../middleware/studentPhoto.js';
import { validate } from '../middleware/validate.js';
import { listStudents, saveStudent } from '../controllers/studentController.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import {
  getStudentProfile,
  updateStudentProfile,
  deleteStudentResume
} from '../controllers/studentProfileController.js';
import { updateStudentProfileSchema } from '../validations/studentProfileValidation.js';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(HTTP_STATUS.OK).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Authentication routes (POST /api/auth/login, GET /api/auth/me)
router.use('/auth', authRoutes);

// Admin management routes (Super Admin only: GET /api/admins, POST /api/admins, etc.)
router.use('/admins', adminRoutes);
router.use('/projects', projectRoutes);

router.get('/students/profile', protectStudent, getStudentProfile);
router.patch(
  '/students/profile',
  protectStudent,
  receiveStudentProfileFiles,
  validate(updateStudentProfileSchema),
  updateStudentProfile
);
router.delete('/students/profile/resume', protectStudent, deleteStudentResume);

router.get('/students', protectAdmin, listStudents);
router.post('/students', protectAdmin, receiveStudentPhoto, saveStudent);
router.patch('/students/:id', protectAdmin, receiveStudentPhoto, saveStudent);

// Contact form submission endpoint (POST /api/contact)
router.use('/contact', contactRoutes);
router.use('/contact-form', contactRoutes); // alias

export default router;

import { Router } from 'express';
import { login, getMe } from '../controllers/authController.js';
import { loginStudent, logoutStudent } from '../controllers/studentAuthController.js';
import { validate } from '../middleware/validate.js';
import { studentLoginSchema } from '../validations/studentAuthValidation.js';
import { protectAdmin } from '../middleware/authMiddleware.js';

const router = Router();

// POST /api/auth/login
router.post('/login', login);

// POST /api/auth/students/login
router.post('/students/login', validate(studentLoginSchema), loginStudent);

// POST /api/auth/students/logout
router.post('/students/logout', logoutStudent);

// GET /api/auth/me (Protected route)
router.get('/me', protectAdmin, getMe);

export default router;

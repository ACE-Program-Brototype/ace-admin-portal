import { Router } from 'express';
import contactRoutes from './contactRoutes.js';
import authRoutes from './authRoutes.js';
import adminRoutes from './adminRoutes.js';
import { protectAdmin } from '../middleware/authMiddleware.js';
import { studentRoutes } from './studentRoutes.js';

export function apiRoutes(handlers) {
  const router = Router();
  router.get('/health', (req, res) => res.json({
    status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime()
  }));
  router.use('/auth', authRoutes);
  router.use('/admins', adminRoutes);
  router.use('/students', studentRoutes(handlers.students, protectAdmin));
  router.use('/contact', contactRoutes);
  router.use('/contact-form', contactRoutes);
  return router;
}

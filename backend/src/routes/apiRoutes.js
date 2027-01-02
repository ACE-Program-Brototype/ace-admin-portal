import { passwordRoutes } from './passwordRoutes.js';
import { Router } from 'express';
import { contactRoutes } from './contactRoutes.js';
import { authRoutes } from './authRoutes.js';
import { adminRoutes } from './adminRoutes.js';
import { studentRoutes } from './studentRoutes.js';
import { projectRoutes } from './projectRoutes.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function apiRoutes(handlers) {
  const { protectAdmin, protectStudent } = handlers.guards;
  const contacts = contactRoutes(handlers.contacts, protectAdmin);
  const router = Router();
  router.get('/health', (req, res) => res.status(HTTP_STATUS.OK).json({
    status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime()
  }));
  router.use('/auth/password', passwordRoutes(handlers.passwords, protectAdmin));
  router.use('/auth', authRoutes(handlers.auth, handlers.studentAuth, protectAdmin));
  router.use('/admins', adminRoutes(handlers.admins, handlers.guards, handlers.passwords));
  router.use('/projects', projectRoutes(handlers.projects, protectStudent));
  router.use('/students', studentRoutes(handlers.students, handlers.studentProfile, handlers.guards));
  router.use('/contact', contacts);
  router.use('/contact-form', contacts);
  return router;
}

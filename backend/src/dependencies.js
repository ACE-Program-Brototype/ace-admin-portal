import { authSettings } from './config/env.js';
import { adminController } from './controllers/adminController.js';
import { authController } from './controllers/authController.js';
import { contactController } from './controllers/contactController.js';
import { studentController } from './controllers/studentController.js';
import { authMiddleware } from './middleware/authMiddleware.js';
import { adminAccess } from './policies/adminAccess.js';
import { createPhotos } from './providers/studentPhotos.js';
import { tokenProvider } from './providers/tokenProvider.js';
import { adminRepository } from './repositories/adminRepository.js';
import { contactRepository } from './repositories/contactRepository.js';
import { studentRepository } from './repositories/studentRepository.js';
import { createAdminService } from './services/adminService.js';
import { createAuthService } from './services/authService.js';
import { createContactService } from './services/contactService.js';
import { createStudentService } from './services/studentService.js';

export function dependencies(env, overrides = {}) {
  const settings = authSettings(env);
  const access = adminAccess(settings.root);
  const {
    admins = adminRepository, students = studentRepository, contacts = contactRepository,
    photos = createPhotos(env), tokens = tokenProvider(settings), clock
  } = overrides;
  const auth = createAuthService(admins, tokens, access);
  return {
    auth: authController(auth),
    admins: adminController(createAdminService(admins, access)),
    contacts: contactController(createContactService(contacts, clock)),
    students: studentController(createStudentService(students, photos)),
    guards: authMiddleware(auth, access)
  };
}

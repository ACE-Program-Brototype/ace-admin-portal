import { contactController } from './controllers/contactController.js';
import { createContactService } from './services/contactService.js';
import { contactRepository } from './repositories/contactRepository.js';
import { createAdminService } from './services/adminService.js';
import { adminController } from './controllers/adminController.js';
import { authSettings } from './config/env.js';
import { adminRepository } from './repositories/adminRepository.js';
import { adminAccess } from './policies/adminAccess.js';
import { tokenProvider } from './providers/tokenProvider.js';
import { authController } from './controllers/authController.js';
import { authMiddleware } from './middleware/authMiddleware.js';
import { createAuthService } from './services/authService.js';
import { studentRepository } from './repositories/studentRepository.js';
import { createStudentService } from './services/studentService.js';
import { createPhotos } from './providers/studentPhotos.js';
import { studentController } from './controllers/studentController.js';

export function dependencies(env, { photos = createPhotos(env) } = {}) {
  const settings = authSettings(env);
  const access = adminAccess(settings.root);
  const auth = createAuthService(adminRepository, tokenProvider(settings), access);
  return {
    auth: authController(auth),
    contacts: contactController(createContactService(contactRepository)),
    admins: adminController(createAdminService(adminRepository, access)),
    guards: authMiddleware(auth, access),
    students: studentController(createStudentService(studentRepository, photos))
  };
}

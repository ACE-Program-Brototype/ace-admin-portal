import { mailSettings } from './config/mail.js';
import { createBrevoProvider } from './providers/brevoProvider.js';
import { credentialRepository } from './repositories/credentialRepository.js';
import { createMailService } from './services/mailService.js';
import { createPasswordService } from './services/passwordService.js';
import { createMailWorker } from './workers/mailWorker.js';
import { passwordController } from './controllers/passwordController.js';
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
  const config = mailSettings(env);
  const mail = createMailService(config, overrides.mailProvider ?? createBrevoProvider(config));
  const credentials = overrides.credentials ?? credentialRepository;
  const passwords = createPasswordService(credentials, mail, config, overrides.now);
  const auth = createAuthService(admins, tokens, access, passwords);
  return {
    auth: authController(auth),
    passwords: passwordController(passwords),
    mailWorker: createMailWorker(credentials, mail, config, overrides.now),
    admins: adminController(createAdminService(admins, access, passwords)),
    contacts: contactController(createContactService(contacts, clock)),
    students: studentController(createStudentService(students, photos)),
    guards: authMiddleware(auth, access)
  };
}

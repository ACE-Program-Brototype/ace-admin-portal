import { mailSettings } from './config/mail.js';
import { createBrevoProvider } from './providers/brevoProvider.js';
import { credentialRepository } from './repositories/credentialRepository.js';
import { createMailService } from './services/mailService.js';
import { createPasswordService } from './services/passwordService.js';
import { createMailWorker } from './workers/mailWorker.js';
import { passwordController } from './controllers/passwordController.js';
import { authSettings, studentAuthSettings } from './config/env.js';
import { adminController } from './controllers/adminController.js';
import { authController } from './controllers/authController.js';
import { contactController } from './controllers/contactController.js';
import { projectController } from './controllers/projectController.js';
import { studentAuthController } from './controllers/studentAuthController.js';
import { studentController } from './controllers/studentController.js';
import { studentProfileController } from './controllers/studentProfileController.js';
import { authMiddleware } from './middleware/authMiddleware.js';
import { studentAuthMiddleware } from './middleware/studentAuthMiddleware.js';
import { adminAccess } from './policies/adminAccess.js';
import { createProjectImages } from './providers/projectImages.js';
import { createPhotos } from './providers/studentPhotos.js';
import { tokenProvider } from './providers/tokenProvider.js';
import { adminRepository } from './repositories/adminRepository.js';
import { contactRepository } from './repositories/contactRepository.js';
import { projectRepository } from './repositories/projectRepository.js';
import { studentRepository } from './repositories/studentRepository.js';
import { createAdminService } from './services/adminService.js';
import { createAuthService } from './services/authService.js';
import { createContactService } from './services/contactService.js';
import { createProjectService } from './services/projectService.js';
import { createStudentAuthService } from './services/studentAuthService.js';
import { createStudentProfileService } from './services/studentProfileService.js';
import { createStudentService } from './services/studentService.js';
import { comparePassword } from './utils/password.js';

export function dependencies(env, overrides = {}) {
  const settings = authSettings(env);
  const studentCookie = studentAuthSettings(env);
  const access = adminAccess(settings.root);
  const {
    admins = adminRepository,
    students = studentRepository,
    contacts = contactRepository,
    projects = projectRepository,
    photos = createPhotos(env),
    projectImages = createProjectImages(env),
    tokens = tokenProvider(settings),
    passwordHasher = { compare: comparePassword },
    clock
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
    studentAuth: studentAuthController(createStudentAuthService(students, tokens, passwordHasher), studentCookie),
    admins: adminController(createAdminService(admins, access, passwords)),
    contacts: contactController(createContactService(contacts, clock)),
    projects: projectController(createProjectService(projects, projectImages)),
    students: studentController(createStudentService(students, photos)),
    studentProfile: studentProfileController(createStudentProfileService(students, photos)),
    guards: {
      ...authMiddleware(auth, access),
      protectStudent: studentAuthMiddleware(tokens, studentCookie.cookieName)
    }
  };
}

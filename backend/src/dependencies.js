import { studentRepository } from './repositories/studentRepository.js';
import { createStudentService } from './services/studentService.js';
import { createPhotos } from './providers/studentPhotos.js';
import { studentController } from './controllers/studentController.js';

export function dependencies(env, { photos = createPhotos(env) } = {}) {
  return {
    students: studentController(createStudentService(studentRepository, photos))
  };
}

import { HTTP_STATUS } from '../constants/statusCodes.js';

export function studentController(service) {
  return {
    async listStudents(req, res) {
      res.json({ success: true, ...await service.listStudents(req.query) });
    },
    async createStudent(req, res) {
      const id = await service.persistStudent(null, req.body, req.file);
      res.status(HTTP_STATUS.CREATED).json({ success: true, id });
    },
    async updateStudent(req, res) {
      const id = await service.persistStudent(req.params.id, req.body, req.file);
      res.json({ success: true, id });
    }
  };
}

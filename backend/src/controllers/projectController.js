import { HTTP_STATUS } from '../constants/statusCodes.js';

export function projectController(service) {
  return {
    async createProject(req, res) {
      const data = await service.createProject(req.student.id, req.body ?? {}, req.files);
      res.status(HTTP_STATUS.CREATED).json({ success: true, data });
    },
    async listProjects(req, res) {
      const data = await service.listProjects(req.student.id);
      res.status(HTTP_STATUS.OK).json({ success: true, data });
    },
    async getProject(req, res) {
      const data = await service.getProject(req.params.id, req.student.id);
      res.status(HTTP_STATUS.OK).json({ success: true, data });
    },
    async deleteProject(req, res) {
      await service.deleteProject(req.params.id, req.student.id);
      res.status(HTTP_STATUS.OK).json({ success: true, message: 'Project deleted.' });
    }
  };
}

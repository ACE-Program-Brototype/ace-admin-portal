export function studentController(service) {
  return {
    async listStudents(req, res) {
      res.json({ success: true, ...await service.listStudents(req.query) });
    },
    async createStudent(req, res) {
      const id = await service.persistStudent(null, req.body, req.file);
      res.status(201).json({ success: true, id });
    },
    async updateStudent(req, res) {
      const id = await service.persistStudent(req.params.id, req.body, req.file);
      res.json({ success: true, id });
    }
  };
}

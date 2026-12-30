import { Project } from '../models/Project.js';

export const projectRepository = {
  prepareCreate(data) {
    const document = new Project(data);
    return {
      validate: () => document.validate(),
      async commit(fields) {
        document.set(fields);
        await document.save();
        return document.toJSON();
      }
    };
  },
  async listByStudent(studentId) {
    const projects = await Project.find({ studentId, is_deleted: { $ne: true } })
      .sort({ createdAt: -1, _id: -1 });
    return projects.map(project => project.toJSON());
  },
  async findByIdForStudent(id, studentId) {
    const project = await Project.findOne({ _id: id, studentId, is_deleted: { $ne: true } });
    return project ? project.toJSON() : null;
  },
  async softDeleteForStudent(id, studentId) {
    const { matchedCount } = await Project.updateOne(
      { _id: id, studentId, is_deleted: { $ne: true } },
      { $set: { is_deleted: true } }
    );
    return matchedCount;
  }
};

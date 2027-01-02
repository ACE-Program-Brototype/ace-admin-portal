import { createProjectSchema } from '../schemas/projectSchema.js';
import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function createProjectService(projects, projectImages) {
  return {
    async createProject(studentId, body, files) {
      const input = createProjectSchema.safeParse(body ?? {});
      if (!input.success) {
        const [issue] = input.error.issues;
        const field = issue.path.join('.');
        throw new HttpError(HTTP_STATUS.BAD_REQUEST, field ? `${field}: ${issue.message}` : issue.message);
      }

      if (!files?.coverImage?.length) {
        throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'A cover picture is required. Upload it as coverImage.');
      }

      const draft = projects.prepareCreate({ ...input.data, studentId });
      let uploaded;

      try {
        await draft.validate();
        if (!projectImages.configured()) {
          throw new HttpError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Project image uploads are not configured yet.');
        }
        try {
          uploaded = await projectImages.uploadImages(files);
        } catch {
          throw new HttpError(HTTP_STATUS.BAD_GATEWAY, 'Project image upload failed. Please try again.');
        }

        return await draft.commit({
          coverImageUrl: uploaded.coverImage.url,
          coverImagePublicId: uploaded.coverImage.publicId,
          screenshots: uploaded.screenshots
        });
      } catch (error) {
        // Keep uploads if the result of the write is unknown.
        if (uploaded && (error.name === 'ValidationError' || [11000, 121].includes(error.code))) {
          await projectImages.discardImages(uploaded.publicIds);
        }
        throw error;
      }
    },

    listProjects: studentId => projects.listByStudent(studentId),

    async getProject(id, studentId) {
      const data = await projects.findByIdForStudent(id, studentId);
      if (!data) throw new HttpError(HTTP_STATUS.NOT_FOUND, 'Project not found.');
      return data;
    },

    async deleteProject(id, studentId) {
      const matchedCount = await projects.softDeleteForStudent(id, studentId);
      if (!matchedCount) throw new HttpError(HTTP_STATUS.NOT_FOUND, 'Project not found.');
    }
  };
}

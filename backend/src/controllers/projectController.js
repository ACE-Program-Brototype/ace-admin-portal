import { Project } from '../models/Project.js';
import { createProjectSchema } from '../schemas/projectSchema.js';
import { hasCloudinaryConfig } from '../services/cloudinaryImages.js';
import { discardProjectImages, uploadProjectImages } from '../services/projectImages.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export async function createProject(req, res, next) {
  const input = createProjectSchema.safeParse(req.body ?? {});
  if (!input.success) {
    const [issue] = input.error.issues;
    const field = issue.path.join('.');
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: field ? `${field}: ${issue.message}` : issue.message
    });
  }

  if (!req.files?.coverImage?.length) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: 'A cover picture is required. Upload it as coverImage.'
    });
  }

  const project = new Project({ ...input.data, studentId: req.student.id });
  let uploaded;

  try {
    await project.validate();
    if (!hasCloudinaryConfig()) {
      return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({ success: false, message: 'Project image uploads are not configured yet.' });
    }
    try {
      uploaded = await uploadProjectImages(req.files);
    } catch {
      return res.status(HTTP_STATUS.BAD_GATEWAY).json({ success: false, message: 'Project image upload failed. Please try again.' });
    }

    project.coverImageUrl = uploaded.coverImage.url;
    project.coverImagePublicId = uploaded.coverImage.publicId;
    project.screenshots = uploaded.screenshots;

    await project.save();
  } catch (error) {
    // Keep uploads if the result of the write is unknown.
    if (uploaded && (error.name === 'ValidationError' || [11000, 121].includes(error.code))) {
      await discardProjectImages(uploaded.publicIds);
    }
    return next(error);
  }
  res.status(HTTP_STATUS.CREATED).json({ success: true, data: project });
}

export async function listProjects(req, res, next) {
  try {
    const data = await Project.find({ studentId: req.student.id, is_deleted: { $ne: true } })
      .sort({ createdAt: -1, _id: -1 });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getProject(req, res, next) {
  try {
    const data = await Project.findOne({
      _id: req.params.id,
      studentId: req.student.id,
      is_deleted: { $ne: true }
    });
    if (!data) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: 'Project not found.' });
    }
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const { matchedCount } = await Project.updateOne(
      { _id: req.params.id, studentId: req.student.id, is_deleted: { $ne: true } },
      { $set: { is_deleted: true } }
    );
    if (!matchedCount) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: 'Project not found.' });
    }
    res.json({ success: true, message: 'Project deleted.' });
  } catch (error) {
    next(error);
  }
}

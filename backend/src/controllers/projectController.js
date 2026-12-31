import { Project } from '../models/Project.js';
import { createProjectSchema, updateProjectSchema } from '../schemas/projectSchema.js';
import { hasCloudinaryConfig } from '../services/cloudinaryImages.js';
import { discardProjectImages, uploadProjectImages } from '../services/projectImages.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

function invalidProjectInput(res, error) {
  const [issue] = error.issues;
  const field = issue.path.join('.');
  return res.status(HTTP_STATUS.BAD_REQUEST).json({
    success: false,
    message: field ? `${field}: ${issue.message}` : issue.message
  });
}

async function discardRejectedUpload(uploaded, error) {
  // Preserve uploads when the database write may have succeeded.
  if (uploaded && (error.name === 'ValidationError' || [11000, 121].includes(error.code))) {
    await discardProjectImages(uploaded.publicIds);
  }
}

export async function createProject(req, res, next) {
  const input = createProjectSchema.safeParse(req.body ?? {});
  if (!input.success) return invalidProjectInput(res, input.error);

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
    await discardRejectedUpload(uploaded, error);
    return next(error);
  }
  res.status(HTTP_STATUS.CREATED).json({ success: true, data: project });
}

export async function updateProject(req, res, next) {
  // Upload middleware checks the files before this handler validates the submitted fields.
  const input = updateProjectSchema.safeParse(req.body ?? {});
  if (!input.success) return invalidProjectInput(res, input.error);

  const { removeScreenshotIds, expectedVersion, ...changes } = input.data;
  const replaceCover = Boolean(req.files?.coverImage?.length);
  const newScreenshotCount = req.files?.screenshots?.length ?? 0;
  const removedIds = new Set(removeScreenshotIds?.map(id => id.toLowerCase()));
  const updateScreenshots = newScreenshotCount > 0 || removedIds.size > 0;
  if (updateScreenshots && expectedVersion === undefined) {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: 'Screenshot edits require the project version.'
    });
  }

  const filter = {
    _id: req.params.id,
    studentId: req.student.id,
    is_deleted: { $ne: true }
  };
  const conflict = () => res.status(HTTP_STATUS.CONFLICT).json({
    success: false,
    message: 'This project changed. Reload the project before saving your edits.'
  });
  let uploaded;

  try {
    const project = await Project.findOne(filter);
    if (!project) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: 'Project not found.' });
    }
    if (updateScreenshots && (project.__v ?? 0) !== expectedVersion) return conflict();

    const previousScreenshots = project.screenshots ?? [];
    const keptScreenshots = previousScreenshots.filter(image => !removedIds.has(String(image?._id)));
    if (previousScreenshots.length - keptScreenshots.length !== removedIds.size) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'One or more screenshots could not be found on this project.'
      });
    }
    // Check the final gallery before uploading any files.
    if (updateScreenshots && keptScreenshots.length + newScreenshotCount > 5) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'A project can have up to five screenshots.'
      });
    }
    if (replaceCover || newScreenshotCount) {
      if (!hasCloudinaryConfig()) {
        return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({ success: false, message: 'Project image uploads are not configured yet.' });
      }
      try {
        uploaded = await uploadProjectImages(req.files);
      } catch {
        return res.status(HTTP_STATUS.BAD_GATEWAY).json({ success: false, message: 'Project image upload failed. Please try again.' });
      }
    }

    if (uploaded?.coverImage) {
      changes.coverImageUrl = uploaded.coverImage.url;
      changes.coverImagePublicId = uploaded.coverImage.publicId;
    }
    if (updateScreenshots) {
      changes.screenshots = [...keptScreenshots, ...(uploaded?.screenshots ?? [])];
    }
    if (!Object.keys(changes).length) return res.json({ success: true, data: project });

    // Check the version again during the write in case another edit saved while files were uploading.
    const data = await Project.findOneAndUpdate(
      { ...filter, __v: project.__v ?? null },
      { $set: { ...changes, __v: (project.__v ?? 0) + 1 } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!data) {
      // The write matched no project, so these new uploads can be safely discarded.
      if (uploaded) await discardProjectImages(uploaded.publicIds);
      if (!await Project.exists(filter)) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: 'Project not found.' });
      }
      return conflict();
    }

    // After saving, discard previously managed images that the project no longer references.
    if (replaceCover || updateScreenshots) {
      const previousImages = [
        replaceCover ? project.coverImagePublicId : undefined,
        ...(updateScreenshots ? previousScreenshots.map(image => image?.publicId) : [])
      ];
      const currentImages = new Set([data.coverImagePublicId, ...(data.screenshots ?? []).map(image => image?.publicId)]);
      const replacedImages = [...new Set(previousImages)]
        .filter(id => id?.startsWith('ace/projects/') && !currentImages.has(id));
      if (replacedImages.length) await discardProjectImages(replacedImages);
    }

    return res.json({ success: true, data });
  } catch (error) {
    await discardRejectedUpload(uploaded, error);
    return next(error);
  }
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

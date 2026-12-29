import { randomUUID } from 'node:crypto';
import { discardCloudinaryImage, uploadCloudinaryImage } from './cloudinaryImages.js';
import { logger } from '../utils/logger.js';

export async function discardProjectImages(publicIds) {
  const results = await Promise.allSettled(publicIds.map(publicId => discardCloudinaryImage(publicId)));
  if (results.some(result => result.status === 'rejected')) {
    logger.warn('Project image cleanup failed');
  }
}

export async function uploadProjectImages({ coverImage: [coverFile] = [], screenshots = [] }) {
  const publicIds = [];
  const assetFolder = process.env.CLOUDINARY_PROJECT_ASSET_FOLDER || 'ACE-project-images';
  const upload = file => {
    const publicId = 'ace/projects/' + randomUUID();
    publicIds.push(publicId);
    return uploadCloudinaryImage(file, { publicId, assetFolder });
  };

  try {
    const coverImage = coverFile && await upload(coverFile);
    const screenshotImages = [];
    for (const file of screenshots) {
      screenshotImages.push(await upload(file));
    }
    return { coverImage, screenshots: screenshotImages, publicIds };
  } catch (error) {
    await discardProjectImages(publicIds);
    throw error;
  }
}

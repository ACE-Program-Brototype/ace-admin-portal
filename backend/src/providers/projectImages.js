import { randomUUID } from 'node:crypto';
import { hasCloudinaryConfig } from '../config/photos.js';
import { discardCloudinaryAsset, loadCloudinaryUploader, uploadCloudinaryAsset } from './cloudinary.js';
import { logger } from '../utils/logger.js';

export function createProjectImages(env, load = loadCloudinaryUploader) {
  const assetFolder = env.CLOUDINARY_PROJECT_ASSET_FOLDER || 'ACE-project-images';

  async function discardImages(publicIds) {
    const results = await Promise.allSettled(
      publicIds.map(publicId => discardCloudinaryAsset(env, load, publicId, 'image'))
    );
    if (results.some(result => result.status === 'rejected')) {
      logger.warn('Project image cleanup failed');
    }
  }

  return {
    configured: () => hasCloudinaryConfig(env),
    discardImages,
    async uploadImages({ coverImage: [coverFile] = [], screenshots = [] }) {
      const publicIds = [];
      const upload = file => {
        const publicId = 'ace/projects/' + randomUUID();
        publicIds.push(publicId);
        return uploadCloudinaryAsset(env, load, file, {
          publicId,
          assetFolder,
          resourceType: 'image',
          allowedFormats: ['jpg', 'jpeg', 'png', 'webp']
        });
      };

      try {
        const coverImage = coverFile && await upload(coverFile);
        const screenshotImages = [];
        for (const file of screenshots) {
          screenshotImages.push(await upload(file));
        }
        return { coverImage, screenshots: screenshotImages, publicIds };
      } catch (error) {
        await discardImages(publicIds);
        throw error;
      }
    }
  };
}

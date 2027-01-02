import { randomUUID } from 'node:crypto';
import { hasCloudinaryConfig } from '../config/photos.js';
import { discardCloudinaryAsset, loadCloudinaryUploader, uploadCloudinaryAsset } from './cloudinary.js';

export function createPhotos(env, load = loadCloudinaryUploader) {
  return {
    configured: () => hasCloudinaryConfig(env),
    async upload(file) {
      const { url, publicId } = await uploadCloudinaryAsset(env, load, file, {
        publicId: 'ace/students/' + randomUUID(),
        assetFolder: env.CLOUDINARY_ASSET_FOLDER,
        resourceType: 'image',
        allowedFormats: ['jpg', 'jpeg', 'png', 'webp']
      });
      return { photoUrl: url, photoPublicId: publicId };
    },
    discard: publicId => discardCloudinaryAsset(env, load, publicId, 'image'),
    async uploadResume(file) {
      const { url, publicId } = await uploadCloudinaryAsset(env, load, file, {
        publicId: 'ace/resumes/' + randomUUID() + '.pdf',
        assetFolder: env.CLOUDINARY_RESUME_FOLDER || 'ACE-students-resumes',
        resourceType: 'raw'
      });
      return { resumeUrl: url, resumePublicId: publicId };
    },
    discardResume: publicId => discardCloudinaryAsset(env, load, publicId, 'raw')
  };
}

import { randomUUID } from 'node:crypto';
import { discardCloudinaryImage, uploadCloudinaryImage } from './cloudinaryImages.js';

export { hasCloudinaryConfig } from './cloudinaryImages.js';

export async function uploadStudentPhoto(file) {
  const { url, publicId } = await uploadCloudinaryImage(file, {
    publicId: 'ace/students/' + randomUUID(),
    assetFolder: process.env.CLOUDINARY_ASSET_FOLDER || 'ACE-students-images'
  });
  return { photoUrl: url, photoPublicId: publicId };
}

// Only discard newly uploaded files when the database explicitly rejected the write.
export function discardStudentPhoto(publicId) {
  return discardCloudinaryImage(publicId);
}

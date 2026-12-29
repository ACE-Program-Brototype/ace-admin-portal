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

export async function uploadStudentResume({ buffer, mimetype }) {
  const cloudinary = await getCloudinary();
  const publicId = 'ace/resumes/' + randomUUID() + '.pdf';
  const asset = await cloudinary.uploader.upload('data:' + mimetype + ';base64,' + buffer.toString('base64'), {
    resource_type: 'raw',
    public_id: publicId,
    overwrite: false,
    asset_folder: process.env.CLOUDINARY_RESUME_FOLDER || 'ACE-students-resumes'
  });
  if (asset.public_id !== publicId || !asset.secure_url?.startsWith('https://res.cloudinary.com/')) {
    throw new Error('Unexpected Cloudinary response');
  }
  return { resumeUrl: asset.secure_url, resumePublicId: publicId };
}

export async function discardStudentResume(publicId) {
  const cloudinary = await getCloudinary();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
}

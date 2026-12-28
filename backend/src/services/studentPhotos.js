import { randomUUID } from 'node:crypto';

export function hasCloudinaryConfig(env = process.env) {
  return Boolean(env.CLOUDINARY_URL ||
    (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET));
}

async function getCloudinary() {
  if (!hasCloudinaryConfig()) throw new Error('Configure Cloudinary in backend/.env');
  const { v2: cloudinary } = await import('cloudinary');
  if (!process.env.CLOUDINARY_URL) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });
  }
  return cloudinary;
}

export async function uploadStudentPhoto({ buffer, mimetype }) {
  const cloudinary = await getCloudinary();
  const publicId = 'ace/students/' + randomUUID();
  const asset = await cloudinary.uploader.upload('data:' + mimetype + ';base64,' + buffer.toString('base64'), {
    resource_type: 'image', public_id: publicId, overwrite: false,
    asset_folder: process.env.CLOUDINARY_ASSET_FOLDER || 'ACE-students-images',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
  });
  if (asset.public_id !== publicId || !asset.secure_url?.startsWith('https://res.cloudinary.com/')) {
    throw new Error('Unexpected Cloudinary response');
  }
  return { photoUrl: asset.secure_url, photoPublicId: publicId };
}

// Only discard newly uploaded files when the database explicitly rejected the write.
export async function discardStudentPhoto(publicId) {
  const cloudinary = await getCloudinary();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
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

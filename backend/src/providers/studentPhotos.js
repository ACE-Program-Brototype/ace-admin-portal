import { randomUUID } from 'node:crypto';
import { hasCloudinaryConfig, photoSettings } from '../config/photos.js';

async function loadUploader() {
  const { v2 } = await import('cloudinary');
  return v2.uploader;
}

export function createPhotos(env, load = loadUploader) {
  return {
    configured: () => hasCloudinaryConfig(env),
    async upload({ buffer, mimetype }) {
      const uploader = await load();
      const publicId = 'ace/students/' + randomUUID();
      const asset = await uploader.upload('data:' + mimetype + ';base64,' + buffer.toString('base64'), {
        ...photoSettings(env), secure: true, resource_type: 'image', public_id: publicId,
        overwrite: false, allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
      });
      if (asset.public_id !== publicId || !asset.secure_url?.startsWith('https://res.cloudinary.com/')) {
        throw new Error('Unexpected Cloudinary response');
      }
      return { photoUrl: asset.secure_url, photoPublicId: publicId };
    },
    async discard(publicId) {
      const uploader = await load();
      const credentials = photoSettings(env);
      delete credentials.asset_folder;
      await uploader.destroy(publicId, { ...credentials, resource_type: 'image' });
    }
  };
}

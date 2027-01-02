import { photoSettings } from '../config/photos.js';

export async function loadCloudinaryUploader() {
  const { v2 } = await import('cloudinary');
  return v2.uploader;
}

export async function uploadCloudinaryAsset(
  env,
  load,
  { buffer, mimetype },
  { publicId, assetFolder, resourceType = 'image', allowedFormats }
) {
  const uploader = await load();
  const options = {
    ...photoSettings(env, assetFolder),
    secure: true,
    resource_type: resourceType,
    public_id: publicId,
    overwrite: false,
    ...(allowedFormats ? { allowed_formats: allowedFormats } : {})
  };
  const asset = await uploader.upload('data:' + mimetype + ';base64,' + buffer.toString('base64'), options);
  if (asset.public_id !== publicId || !asset.secure_url?.startsWith('https://res.cloudinary.com/')) {
    throw new Error('Unexpected Cloudinary response');
  }
  return { url: asset.secure_url, publicId };
}

export async function discardCloudinaryAsset(env, load, publicId, resourceType = 'image') {
  const uploader = await load();
  const credentials = photoSettings(env);
  delete credentials.asset_folder;
  await uploader.destroy(publicId, { ...credentials, resource_type: resourceType });
}

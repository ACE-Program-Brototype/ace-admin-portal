export function photoSettings(env, assetFolder = env.CLOUDINARY_ASSET_FOLDER) {
  if (env.CLOUDINARY_URL) {
    const url = new URL(env.CLOUDINARY_URL);
    if (url.protocol !== 'cloudinary:') throw new Error('Invalid CLOUDINARY_URL');
    return { cloud_name: url.hostname, api_key: decodeURIComponent(url.username),
      api_secret: decodeURIComponent(url.password), asset_folder: assetFolder };
  }
  return { cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET, asset_folder: assetFolder };
}

export function hasCloudinaryConfig(env) {
  try {
    const settings = photoSettings(env);
    return Boolean(settings.cloud_name && settings.api_key && settings.api_secret);
  } catch {
    return false;
  }
}

import multer from 'multer';
import { matchesImage } from '../utils/matchesImage.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 6, fields: 20, fieldSize: 32 * 1024 }
}).fields([
  { name: 'coverImage', maxCount: 1 },
  { name: 'screenshots', maxCount: 5 }
]);

export function receiveProjectImages(req, res, next) {
  receive(req, res, error => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(HTTP_STATUS.PAYLOAD_TOO_LARGE).json({ success: false, message: 'Each project image must be 5 MB or smaller.' });
    }
    if (error?.code === 'LIMIT_FILE_COUNT' || error?.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Use coverImage for one cover and screenshots for up to five screenshots.' });
    }
    if (error) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Invalid project form data.' });
    }
    for (const image of Object.values(req.files ?? {}).flat()) {
      if (
        image.mimetype === 'image/jpg' ||
        (image.mimetype === 'application/octet-stream' && /\.jpe?g$/i.test(image.originalname))
      ) {
        image.mimetype = 'image/jpeg';
      }
      if (!matchesImage(image)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Project images must be JPEG, PNG or WebP files.' });
      }
    }
    next();
  });
}

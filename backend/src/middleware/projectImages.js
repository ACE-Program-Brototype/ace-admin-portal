import multer from 'multer';
import { matchesImage } from '../utils/matchesImage.js';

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
      return res.status(413).json({ success: false, message: 'Each project image must be 5 MB or smaller.' });
    }
    if (error?.code === 'LIMIT_FILE_COUNT' || error?.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ success: false, message: 'Use coverImage for one cover and screenshots for up to five screenshots.' });
    }
    if (error) {
      return res.status(400).json({ success: false, message: 'Invalid project form data.' });
    }
    if (!Object.values(req.files ?? {}).flat().every(matchesImage)) {
      return res.status(400).json({ success: false, message: 'Project images must be JPEG, PNG or WebP files.' });
    }
    next();
  });
}

import multer from 'multer';
import { matchesImage } from '../utils/matchesImage.js';

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 7, fieldSize: 8192 }
}).single('photo');

export function receiveStudentPhoto(req, res, next) {
  receive(req, res, error => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ success: false, message: 'Choose a photo up to 5 MB.' });
    }
    if (error || (req.file && !matchesImage(req.file))) {
      return res.status(400).json({ success: false, message: 'Choose one JPEG, PNG or WebP photo.' });
    }
    next();
  });
}

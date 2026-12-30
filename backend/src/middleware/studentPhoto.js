import multer from 'multer';
import { HTTP_STATUS } from '../constants/statusCodes.js';

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 7, fieldSize: 8192 }
}).single('photo');

function matchesImage({ mimetype, buffer }) {
  switch (mimetype) {
    case 'image/jpeg':
      return buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
    case 'image/png':
      return buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    case 'image/webp':
      return buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP';
    default:
      return false;
  }
}

export function receiveStudentPhoto(req, res, next) {
  receive(req, res, error => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(HTTP_STATUS.PAYLOAD_TOO_LARGE).json({ success: false, message: 'Choose a photo up to 5 MB.' });
    }
    if (error || (req.file && !matchesImage(req.file))) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Choose one JPEG, PNG or WebP photo.' });
    }
    next();
  });
}

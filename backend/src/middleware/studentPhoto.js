import multer from 'multer';
import { matchesImage } from '../utils/matchesImage.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

const storage = multer.memoryStorage();
const baseLimits = { fileSize: 5 * 1024 * 1024, fields: 7, fieldSize: 8192 };

const receive = multer({
  storage,
  limits: { ...baseLimits, files: 1 }
}).single('photo');

const receiveProfileFiles = multer({
  storage,
  limits: { ...baseLimits, files: 2 }
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'resume', maxCount: 1 }
]);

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

function matchesPdf({ mimetype, buffer }) {
  return mimetype === 'application/pdf' && buffer.subarray(0, 5).toString('latin1') === '%PDF-';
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

export function receiveStudentProfileFiles(req, res, next) {
  receiveProfileFiles(req, res, error => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(HTTP_STATUS.PAYLOAD_TOO_LARGE).json({ success: false, message: 'Choose files up to 5 MB each.' });
    }
    if (error) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Invalid file upload.' });
    }
    const photo = req.files?.photo?.[0];
    if (photo && !matchesImage(photo)) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Choose one JPEG, PNG or WebP photo.' });
    }
    const resume = req.files?.resume?.[0];
    if (resume && !matchesPdf(resume)) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Choose one PDF resume up to 5 MB.' });
    }
    next();
  });
}

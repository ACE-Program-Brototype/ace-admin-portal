import { parseContactForm } from '../validators/contact.js';

export function validateContactForm(req, res, next) {
  req.body = parseContactForm(req.body);
  next();
}

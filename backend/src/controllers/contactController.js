import { HTTP_STATUS } from '../constants/statusCodes.js';

const duplicateMessage =
  "Thank you for reaching out to us! It appears we have already received an enquiry " +
  "from you, and our team is actively reviewing your submission. We truly appreciate " +
  "your enthusiasm and patience — we will be in touch with you very soon.";

export function contactController(service) {
  return {
    async submitContactForm(req, res) {
      const result = await service.submitContact(req.body);
      if (result.duplicate) return res.json({ success: true, duplicate: true, message: duplicateMessage });
      res.status(HTTP_STATUS.CREATED).json({ success: true, message: 'Contact form submitted successfully', data: result.data });
    },
    async getContactSubmissions(req, res) {
      res.json({ success: true, ...await service.listContacts(req.query) });
    },
    async getContactSubmissionById(req, res) {
      res.json({ success: true, data: await service.getContact(req.params.id) });
    },
    async updateEnquiryStatus(req, res) {
      const data = await service.updateLifecycle(req.params.id, req.body, req.query, req.user);
      res.json({ success: true, message: 'Enquiry status updated to ' + data.status + ' successfully', data });
    }
  };
}

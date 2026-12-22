import mongoose from 'mongoose';
import { ContactSubmission } from '../models/ContactSubmission.js';
import { ENQUIRY_STATUSES, VALID_STATUS_TRANSITIONS } from '../policies/enquiry.js';
import { formatSubmission } from '../presenters/contact.js';

const duplicateMessage =
  "Thank you for reaching out to us! It appears we have already received an enquiry " +
  "from you, and our team is actively reviewing your submission. We truly appreciate " +
  "your enthusiasm and patience — we will be in touch with you very soon.";

export function contactController(service) {
  return {
    async submitContactForm(req, res) {
      const result = await service.submitContact(req.body);
      if (result.duplicate) return res.json({ success: true, duplicate: true, message: duplicateMessage });
      res.status(201).json({ success: true, message: 'Contact form submitted successfully', data: result.data });
    },
    async getContactSubmissions(req, res) {
      res.json({ success: true, ...await service.listContacts(req.query) });
    },
    async getContactSubmissionById(req, res) {
      res.json({ success: true, data: await service.getContact(req.params.id) });
    },
    updateEnquiryStatus
  };
}

const updateEnquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status: targetStatus, scheduledAt, meetLink, feedback, notes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid submission ID format'
      });
    }

    if (!targetStatus || !ENQUIRY_STATUSES.includes(targetStatus.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values are: ${ENQUIRY_STATUSES.join(', ')}`
      });
    }

    const newStatus = targetStatus.toUpperCase();
    const submission = await ContactSubmission.findById(id);

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Contact enquiry not found'
      });
    }

    const currentStatus = submission.status || 'ENQUIRED';
    const isStatusChanged = newStatus !== currentStatus;

    // Validate transition (Admins can override via UI, while strict workflow applies otherwise)
    const allowedTransitions = VALID_STATUS_TRANSITIONS[currentStatus] || [];
    const isOverride = req.body.adminOverride === true || req.query.override === 'true';
    if (isStatusChanged && !isOverride && !allowedTransitions.includes(newStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from "${currentStatus}" to "${newStatus}". Allowed transitions from "${currentStatus}" are: ${
          allowedTransitions.length > 0 ? allowedTransitions.join(', ') : 'None (Terminal status)'
        }`
      });
    }

    // Specific validation: ON SCHEDULING -> date and time required
    let parsedScheduledAt = null;
    if (newStatus === 'SCHEDULED') {
      if (!scheduledAt) {
        return res.status(400).json({
          success: false,
          message: 'Date and time are required when scheduling an enquiry'
        });
      }
      parsedScheduledAt = new Date(scheduledAt);
      if (isNaN(parsedScheduledAt.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid date and time for scheduling'
        });
      }
    }

    // Specific validation: ON SELECTED / REJECTED -> feedback required
    if (newStatus === 'SELECTED' || newStatus === 'REJECTED') {
      if (!feedback || !feedback.trim()) {
        return res.status(400).json({
          success: false,
          message: `Feedback is required when marking an enquiry as ${newStatus}`
        });
      }
    }

    const trimmedMeetLink = meetLink !== undefined ? (meetLink ? meetLink.trim() : '') : undefined;
    const isDecisionStatus = newStatus === 'SELECTED' || newStatus === 'REJECTED';
    const trimmedFeedback = isDecisionStatus && feedback ? feedback.trim() : '';
    const trimmedNotes = notes ? notes.trim() : '';

    const isScheduledChanged =
      newStatus === 'SCHEDULED' &&
      (!submission.scheduledAt ||
        parsedScheduledAt.getTime() !== new Date(submission.scheduledAt).getTime() ||
        (trimmedMeetLink !== undefined && trimmedMeetLink !== (submission.meetLink || '')));
    const isFeedbackChanged =
      Boolean(trimmedFeedback) && trimmedFeedback !== (submission.feedback || '');
    const hasNotes = Boolean(trimmedNotes);

    if (!isStatusChanged && !isScheduledChanged && !isFeedbackChanged && !hasNotes) {
      return res.status(400).json({
        success: false,
        message: `Enquiry is already in "${currentStatus}" status with no new evaluation changes`
      });
    }

    // Apply status and fields
    submission.status = newStatus;
    if (newStatus === 'SCHEDULED') {
      submission.scheduledAt = parsedScheduledAt;
      if (trimmedMeetLink !== undefined) {
        submission.meetLink = trimmedMeetLink;
      }
    }
    if (trimmedFeedback) {
      submission.feedback = trimmedFeedback;
    } else if (isStatusChanged && newStatus !== 'ONBOARDED') {
      submission.feedback = '';
    }

    // Record history
    const historyItem = {
      status: newStatus,
      previousStatus: currentStatus,
      changedBy: req.user?._id || req.user?.id || null,
      changedByName: req.user?.name || req.user?.email || 'Admin',
      changedByEmail: req.user?.email || '',
      changedAt: new Date(),
      feedback: trimmedFeedback,
      notes: trimmedNotes,
      scheduledAt: parsedScheduledAt,
      meetLink: trimmedMeetLink || ''
    };

    if (!submission.statusHistory || submission.statusHistory.length === 0) {
      submission.statusHistory = [
        {
          status: currentStatus,
          previousStatus: null,
          changedByName: 'Candidate (Form Submission)',
          changedAt: submission.createdAt || new Date(),
          notes: submission.message || 'Initial contact enquiry'
        }
      ];
    }
    submission.statusHistory.push(historyItem);
    submission.markModified('statusHistory');

    await submission.save();


    res.status(200).json({
      success: true,
      message: `Enquiry status updated to ${newStatus} successfully`,
      data: formatSubmission(submission.toObject())
    });
  } catch (error) {
    next(error);
  }
};

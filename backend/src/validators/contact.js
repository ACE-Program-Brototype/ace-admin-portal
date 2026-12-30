import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { submissionDateRange } from '../utils/submissionDateRange.js';
import { ENQUIRY_STATUSES } from '../policies/enquiry.js';

export const DOMAIN_OPTIONS = [
  'MERN',
  'MEAN',
  'Python Django',
  'Dot Net',
  'Golang',
  'Datascience',
  'Machine Learning',
  'Software Testing',
  'Game Development',
  'Java Spring Boot',
  'Flutter',
  'Android Kotlin',
  'Devops',
  'Cyber Security',
  'Swift IOS',
];

export function canonicalDomain(value) {
  return DOMAIN_OPTIONS.find(option => option.toLowerCase() === value.toLowerCase());
}

export function parseContactForm(body = {}) {
  const errors = {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    errors.name = 'Name is required';
  } else if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters long';
  } else if (name.length > 70) {
    errors.name = 'Name cannot exceed 70 characters';
  } else if (!/^[a-zA-Z\s.'-]+$/.test(name)) {
    errors.name = 'Name can only contain letters, spaces, hyphens, and dots';
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!email) {
    errors.email = 'Email address is required';
  } else if (email.length > 150) {
    errors.email = 'Email address is too long';
  } else if (!emailRegex.test(email)) {
    errors.email = 'Please provide a valid email address';
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (!phone) {
    errors.phone = 'Phone number is required';
  } else if (!/^\d+$/.test(phone)) {
    errors.phone = 'Phone number must contain numbers only';
  } else if (phone.length < 10 || phone.length > 15) {
    errors.phone = 'Phone number must be between 10 and 15 digits';
  }

  let isBrototypeStudent = typeof body.isBrototypeStudent === 'string'
    ? body.isBrototypeStudent.trim().toLowerCase()
    : '';

  if (typeof body.isBrototypeStudent === 'boolean') {
    isBrototypeStudent = body.isBrototypeStudent ? 'yes' : 'no';
  }

  if (!isBrototypeStudent) {
    errors.isBrototypeStudent = 'Please specify whether you are a Brototype student';
  } else if (!['yes', 'no'].includes(isBrototypeStudent)) {
    errors.isBrototypeStudent = 'isBrototypeStudent must be either "yes" or "no"';
  }

  let batchNumber = '';
  let domain = '';

  if (isBrototypeStudent === 'yes') {
    batchNumber = typeof body.batchNumber === 'string' ? body.batchNumber.trim() : '';
    const rawDomain = typeof body.domain === 'string' ? body.domain.trim() : '';

    if (!batchNumber) {
      errors.batchNumber = 'Batch number is required for Brototype students';
    } else if (batchNumber.length < 2 || batchNumber.length > 30) {
      errors.batchNumber = 'Batch number must be between 2 and 30 characters';
    }

    if (!rawDomain) {
      errors.domain = 'Domain is required for Brototype students';
    } else {
      const matchedDomain = canonicalDomain(rawDomain);
      if (!matchedDomain) {
        errors.domain = `Please select a valid domain (${DOMAIN_OPTIONS.join(', ')})`;
      } else {
        domain = matchedDomain;
      }
    }
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (message && message.length > 2000) {
    errors.message = 'Message cannot exceed 2000 characters';
  }

  if (Object.keys(errors).length) throw new HttpError(HTTP_STATUS.BAD_REQUEST, Object.values(errors)[0], errors);
  return { name, email, phone, isBrototypeStudent, batchNumber, domain, message };
}

export function parseContactList(query) {
  const { lifecycleStatus, status, sheetSyncStatus, isBrototypeStudent, startDate, endDate } = query;
  const criteria = {
    page: Math.max(1, parseInt(query.page, 10) || 1),
    limit: Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20)),
    sort: query.sort || '-createdAt',
    search: query.search?.trim(), domain: query.domain?.trim()
  };
  if (lifecycleStatus && lifecycleStatus !== 'all') {
    criteria.status = lifecycleStatus.toUpperCase();
  } else if (ENQUIRY_STATUSES.includes(status?.toUpperCase())) {
    criteria.status = status.toUpperCase();
  }
  if (sheetSyncStatus && sheetSyncStatus !== 'all') {
    criteria.sheetSyncStatus = sheetSyncStatus.toLowerCase();
  } else if (['pending', 'synced', 'failed'].includes(status?.toLowerCase())) {
    criteria.sheetSyncStatus = status.toLowerCase();
  }
  const category = isBrototypeStudent?.toLowerCase();
  if (['yes', 'brototype'].includes(category)) criteria.isBrototypeStudent = 'yes';
  if (['no', 'general'].includes(category)) criteria.isBrototypeStudent = 'no';
  if (startDate || endDate) {
    criteria.range = submissionDateRange(startDate, endDate);
    if (!criteria.range) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invalid submission date range');
  }
  return criteria;
}

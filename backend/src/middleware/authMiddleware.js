import jwt from 'jsonwebtoken';
import { Admin } from '../models/Admin.js';
import { Student } from '../models/Student.js';
import { logger } from '../utils/logger.js';

function getBearerToken(req) {
  return req.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
}

/**
 * Middleware to protect routes and verify admin JWT token.
 */
export const protectAdmin = async (req, res, next) => {
  const token = getBearerToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authentication token provided.'
    });
  }

  try {
    const secret = process.env.JWT_SECRET || 'ace_admin_portal_default_secret_key';
    const decoded = jwt.verify(token, secret);
    if (decoded.role === 'student') {
      return res.status(401).json({ success: false, message: 'An admin token is required.' });
    }

    const admin = await Admin.findById(decoded.id);
    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token: Admin account does not exist.'
      });
    }

    if (admin.isBlocked) {
      return res.status(403).json({
        success: false,
        message: 'Your administrator account has been blocked.'
      });
    }

    req.user = admin;
    next();
  } catch (error) {
    logger.warn(`[Auth Middleware] Token verification failed: ${error.message}`);
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

/**
 * Middleware to protect routes and verify student JWT token.
 */
export const protectStudent = async (req, res, next) => {
  const token = getBearerToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Student authentication required.'
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(503).json({
      success: false,
      message: 'Student authentication is unavailable.'
    });
  }

  try {
    const decoded = jwt.verify(token, secret);
    const { id: studentId = decoded.studentId, exp, role } = decoded;
    if (
      role !== 'student'    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token: Student claims are invalid.'
      });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token: Student account does not exist.'
      });
    }

    req.user = student;
    next();
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) return next(error);

    logger.warn(`[Auth Middleware] Student token verification failed: ${error.message}`);
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

/**
 * Middleware to restrict access exclusively to Super Admins.
 */
export const requireSuperAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  const isSuper =
    req.user.isSuperAdmin === true ||
    req.user.role === 'superadmin' ||
    req.user.email.toLowerCase() === (process.env.ADMIN_EMAIL || 'admin@ace.com').toLowerCase().trim();

  if (!isSuper) {
    logger.warn(`[Access Denied] Admin ${req.user.email} attempted superadmin operation.`);
    return res.status(403).json({
      success: false,
      message: 'Access denied: Super Administrator privileges are required for this action.'
    });
  }

  next();
};

import { logger } from '../utils/logger.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

const parseOrigins = (value = '') =>
  value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

/**
 * Returns the list of allowed CORS origins configured via ALLOWED_ORIGINS / CLIENT_URL.
 * Evaluated dynamically so dotenv.config() values are always available despite ESM import hoisting.
 */
export const getAllowedOrigins = () =>
  Array.from(
    new Set([
      ...parseOrigins(process.env.ALLOWED_ORIGINS),
      ...parseOrigins(process.env.CLIENT_URL)
    ])
  );

export const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (like curl, Postman, server-to-server) with no origin header
    if (!origin) {
      return callback(null, true);
    }

    const allowedOrigins = getAllowedOrigins();
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    logger.warn(`[CORS Blocked] Request from unauthorized origin: ${origin}`);
    const error = new Error(`Not allowed by CORS: Origin "${origin}" is not authorized`);
    error.status = HTTP_STATUS.FORBIDDEN;
    return callback(error);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  optionsSuccessStatus: HTTP_STATUS.OK
};

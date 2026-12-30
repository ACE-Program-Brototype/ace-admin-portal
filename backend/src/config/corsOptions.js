import { HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export const parseOrigins = (value = '') =>
  value.split(',').map(origin => origin.trim().replace(/\/+$/, '')).filter(Boolean);

export function getAllowedOrigins(env) {
  return new Set([...parseOrigins(env.ALLOWED_ORIGINS), ...parseOrigins(env.CLIENT_URL)]);
}

export function corsOptions(env) {
  const allowed = getAllowedOrigins(env);
  return {
    origin(origin, callback) {
      if (!origin || allowed.has(origin)) return callback(null, true);
      callback(new HttpError(HTTP_STATUS.FORBIDDEN, 'Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    optionsSuccessStatus: HTTP_STATUS.OK
  };
}

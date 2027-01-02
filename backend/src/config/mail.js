import { parseOrigins } from './corsOptions.js';
import { required } from './env.js';

function number(env, key, fallback, min, max) {
  const value = Number(env[key] || fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error('Invalid ' + key);
  return value;
}

function mailbox(value) {
  if (!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(value)) throw new Error('Invalid mail address');
  return value.toLowerCase();
}

function portalOrigin(env) {
  const explicit = env.ADMIN_PORTAL_URL?.trim();
  if (explicit) return explicit;
  const clients = parseOrigins(env.CLIENT_URL);
  if (clients.length === 1) return clients[0];
  return required(env, 'ADMIN_PORTAL_URL');
}

export function mailSettings(env) {
  const mode = env.MAIL_MODE || 'live';
  const production = env.NODE_ENV === 'production';
  if (!['sandbox', 'live'].includes(mode)) throw new Error('Invalid MAIL_MODE');
  if (production && mode !== 'live') throw new Error('Production requires live mail');
  const secret = required(env, 'OTP_SECRET');
  if (secret.trim().length < 32 || secret === env.JWT_SECRET) throw new Error('Use a separate OTP_SECRET');
  let portal;
  try {
    portal = new URL(portalOrigin(env));
  } catch (error) {
    if (error.message.includes('ADMIN_PORTAL_URL')) throw error;
    throw new Error('Invalid ADMIN_PORTAL_URL');
  }
  const local = ['localhost', '127.0.0.1'].includes(portal.hostname);
  if (portal.username || portal.password || portal.search || portal.hash || portal.pathname !== '/' ||
      (portal.protocol !== 'https:' && !(local && !production && portal.protocol === 'http:'))) {
    throw new Error('Invalid ADMIN_PORTAL_URL');
  }
  const name = required(env, 'MAIL_FROM_NAME');
  if (/[\r\n]/.test(name)) throw new Error('Invalid MAIL_FROM_NAME');
  const email = mailbox(required(env, 'MAIL_FROM_EMAIL'));
  const recipients = mode === 'live' ? (env.MAIL_ALLOWED_RECIPIENTS?.trim() || '*') : '*';
  return {
    mode, secret, loginUrl: new URL('/login', portal).href,
    apiKey: required(env, 'BREVO_API_KEY'),
    sender: { name, email }, replyTo: { email: mailbox(env.MAIL_REPLY_TO || email) },
    allowed: recipients === '*' ? null : new Set(recipients.split(',').map(item => mailbox(item.trim()))),
    timeout: number(env, 'MAIL_REQUEST_TIMEOUT_MS', 10000, 1000, 30000),
    retries: number(env, 'MAIL_MAX_RETRIES', 3, 0, 5),
    digits: number(env, 'OTP_LENGTH', 6, 6, 8),
    otpMinutes: number(env, 'OTP_EXPIRY_MINUTES', 10, 1, 30),
    attempts: number(env, 'OTP_MAX_ATTEMPTS', 5, 1, 10),
    cooldown: number(env, 'OTP_RESEND_COOLDOWN_SECONDS', 60, 15, 600),
    grantMinutes: number(env, 'PASSWORD_GRANT_EXPIRY_MINUTES', 5, 1, 15),
    inviteHours: number(env, 'ADMIN_INVITE_EXPIRY_HOURS', 24, 1, 72),
    rateLimitWindowMinutes: number(env, 'RATE_LIMIT_WINDOW_MINUTES', 15, 1, 60)
  };
}

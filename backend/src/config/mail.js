import { randomBytes } from 'node:crypto';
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

export function mailSettings(env) {
  const mode = env.MAIL_MODE || 'mock';
  const production = env.NODE_ENV === 'production';
  if (!['mock', 'sandbox', 'live'].includes(mode)) throw new Error('Invalid MAIL_MODE');
  if (production && mode !== 'live') throw new Error('Production requires live mail');
  const offline = mode === 'mock';
  const secret = offline && !env.OTP_SECRET ? randomBytes(32).toString('hex') : required(env, 'OTP_SECRET');
  if (secret.trim().length < 32 || secret === env.JWT_SECRET) throw new Error('Use a separate OTP_SECRET');
  const portal = new URL(offline && !env.ADMIN_PORTAL_URL ? 'http://localhost:5173' : required(env, 'ADMIN_PORTAL_URL'));
  const local = ['localhost', '127.0.0.1'].includes(portal.hostname);
  if (portal.username || portal.password || portal.search || portal.hash || portal.pathname !== '/' ||
      (portal.protocol !== 'https:' && !(local && !production && portal.protocol === 'http:'))) {
    throw new Error('Invalid ADMIN_PORTAL_URL');
  }
  const name = offline && !env.MAIL_FROM_NAME ? 'ACE' : required(env, 'MAIL_FROM_NAME');
  if (/[\r\n]/.test(name)) throw new Error('Invalid MAIL_FROM_NAME');
  const email = offline && !env.MAIL_FROM_EMAIL ? 'mock@example.test' : mailbox(required(env, 'MAIL_FROM_EMAIL'));
  const recipients = mode === 'live' ? required(env, 'MAIL_ALLOWED_RECIPIENTS').trim() : '*';
  return {
    mode, secret, loginUrl: new URL('/login', portal).href,
    apiKey: offline ? undefined : required(env, 'BREVO_API_KEY'),
    sender: { name, email }, replyTo: { email: mailbox(env.MAIL_REPLY_TO || email) },
    allowed: recipients === '*' ? null : new Set(recipients.split(',').map(item => mailbox(item.trim()))),
    timeout: number(env, 'MAIL_REQUEST_TIMEOUT_MS', 10000, 1000, 30000),
    retries: number(env, 'MAIL_MAX_RETRIES', 3, 0, 5),
    digits: number(env, 'OTP_LENGTH', 6, 6, 8),
    otpMinutes: number(env, 'OTP_EXPIRY_MINUTES', 10, 1, 30),
    attempts: number(env, 'OTP_MAX_ATTEMPTS', 5, 1, 10),
    cooldown: number(env, 'OTP_RESEND_COOLDOWN_SECONDS', 60, 15, 600),
    grantMinutes: number(env, 'PASSWORD_GRANT_EXPIRY_MINUTES', 5, 1, 15),
    inviteHours: number(env, 'ADMIN_INVITE_EXPIRY_HOURS', 24, 1, 72)
  };
}

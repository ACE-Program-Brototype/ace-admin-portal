import { HTTP_STATUS } from '../constants/statusCodes.js';

const endpoint = 'https://api.brevo.com/v3/smtp/email';

// Translate rejections into fixed categories. Provider text can contain IPs and account details.
async function rejection(response) {
  if (response.status === HTTP_STATUS.UNAUTHORIZED) {
    const body = await response.json().catch(() => null);
    const blocked = typeof body?.message === 'string' && /unrecogni[sz]ed IP address/i.test(body.message);
    return blocked ? 'ip_blocked' : 'unauthorized';
  }
  return response.status === HTTP_STATUS.FORBIDDEN ? 'forbidden' : 'rejected';
}

export function createBrevoProvider(settings, request = fetch) {
  const { mode, apiKey, sender, replyTo, timeout, allowed } = settings;

  async function sendEmail({ email, subject, htmlContent, textContent }) {
    if (allowed && !allowed.has(email.toLowerCase())) return { status: 'failed' };

    const body = { sender, replyTo, to: [{ email }], subject, htmlContent, textContent };
    if (mode === 'sandbox') body.headers = { 'X-Sib-Sandbox': 'drop' };
    try {
      const response = await request(endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
        headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body)
      });
      if (response.status === HTTP_STATUS.CREATED) {
        const { messageId } = await response.json();
        if (!messageId) return { status: 'unknown' };
        return { status: mode === 'sandbox' ? 'simulated' : 'accepted', messageId };
      }
      if (response.status === HTTP_STATUS.TOO_MANY_REQUESTS) {
        const seconds = Number(response.headers.get('retry-after'));
        return { status: 'retry', delayMs: Number.isFinite(seconds) ? seconds * 1000 : 0 };
      }
      if (response.status >= HTTP_STATUS.INTERNAL_SERVER_ERROR || response.status === HTTP_STATUS.REQUEST_TIMEOUT) return { status: 'unknown' };
      return { status: 'failed', reason: await rejection(response) };
    } catch {
      // The provider may have accepted the request before the timeout.
      return { status: 'unknown' };
    }
  }

  return { sendEmail };
}

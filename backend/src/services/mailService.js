import { randomBytes, randomInt, randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { renderAdminMail } from '../templates/adminMail.js';

export function createMailService(settings, provider) {
  function digest(...values) {
    return createHmac('sha256', settings.secret).update(JSON.stringify(values)).digest('hex');
  }

  function matches(expected, ...values) {
    if (typeof expected !== 'string' || !/^[a-f0-9]{64}$/.test(expected)) return false;
    return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(digest(...values), 'hex'));
  }

  function enqueue(state, purpose, now) {
    const previous = state.jobs.find(job => job.purpose === purpose);
    if (previous && now - previous.createdAt < settings.cooldown * 1000) return false;
    delete state.proofs[purpose];
    state.jobs = state.jobs.filter(job => job.purpose !== purpose);
    state.jobs.push({
      id: randomUUID(), purpose, mode: settings.mode, createdAt: now, nextAt: now, attempts: 0, status: 'queued'
    });
    return true;
  }

  function issue(account, job, now) {
    const { purpose } = job;
    if (purpose === 'changed') return;
    const invite = purpose === 'invite';
    const value = invite ? randomBytes(18).toString('base64url') + '!aA1'
      : String(randomInt(10 ** settings.digits)).padStart(settings.digits, '0');
    const lifetime = invite ? settings.inviteHours * 3600000 : settings.otpMinutes * 60000;
    account.state.proofs[purpose] = {
      generation: job.id, expiresAt: now + lifetime, attempts: 0,
      digest: digest(account.id, account.email, purpose, job.id, value)
    };
    return value;
  }

  function send(account, job, value) {
    return provider.sendEmail(renderAdminMail(settings, account, job.purpose, value));
  }

  return { digest, matches, enqueue, issue, send };
}

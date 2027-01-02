import { randomBytes } from 'node:crypto';
import { HttpError, assertId } from '../utils/http.js';
import { checkPassword, normalizeEmail } from '../validators/admin.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';

const MS_PER_MINUTE = 60_000;

const invalidCode = () => new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invalid or expired code. Request another code if needed.');
const invalidGrant = () => new HttpError(HTTP_STATUS.BAD_REQUEST, 'This verification has expired. Start again.');
const conflict = () => new HttpError(HTTP_STATUS.CONFLICT, 'Account changed. Please start again.');
const throttled = () => new HttpError(HTTP_STATUS.TOO_MANY_REQUESTS, 'Too many attempts. Please try again later.');

function checkActor(account, actor) {
  if (!account || account.pending || account.isBlocked || actor.id !== account.id || actor.version !== account.version) {
    throw new HttpError(HTTP_STATUS.UNAUTHORIZED, 'Please sign in again.');
  }
}

export function createPasswordService(repository, mail, settings, now = Date.now) {
  const { cooldown, digits, attempts, grantMinutes, rateLimitWindowMinutes } = settings;

  // Use shared, expiring counters. A resend must not replenish the verification budget.
  async function allow(action, ip, identity, budget) {
    const interval = rateLimitWindowMinutes * MS_PER_MINUTE;
    const bucket = Math.floor(now() / interval);
    const expiry = new Date((bucket + 1) * interval);
    const take = (scope, value, count) =>
      repository.takeAttempt(mail.digest(action, scope, value, bucket), expiry, count);
    if (!await take('ip', ip, budget * 10)) throw throttled();
    return take('account', identity, budget);
  }

  async function checkLoginLimit(email, ip) {
    if (!await allow('login', ip, email, 15)) throw throttled();
  }

  function canDeliver(email) {
    return !settings.allowed || settings.allowed.has(email);
  }

  function requireDelivery(email) {
    if (!canDeliver(email)) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Mail delivery is restricted. Use an approved test email address.');
    }
  }

  function invitation(email) {
    requireDelivery(email);
    const security = { jobs: [], proofs: {} };
    mail.enqueue(security, 'invite', now());
    return {
      accountStatus: 'pending', invitationStatus: 'queued', security,
      password: randomBytes(32).toString('hex')
    };
  }

  async function resend(id, ip) {
    assertId(id, 'Invalid administrator ID format');
    if (!await allow('invite', ip, id.toLowerCase(), 5)) throw throttled();
    const account = await repository.byId(id);
    if (!account?.pending || account.isBlocked) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Invitation unavailable.');
    requireDelivery(account.email);
    if (!mail.enqueue(account.state, 'invite', now())) throw throttled();
    if (!await account.commit()) throw conflict();
  }

  async function requestRecovery(email, ip) {
    const normalized = normalizeEmail(typeof email === 'string' ? email : '');
    const permitted = await allow('forgot-send', ip, normalized, 5);
    const account = await repository.byEmail(normalized);
    if (permitted && account && !account.pending && !account.isBlocked && canDeliver(normalized) &&
        mail.enqueue(account.state, 'forgot', now())) {
      // Concurrent requests get the same public acknowledgement. Only the winning job is sent.
      await account.commit();
    }
  }

  async function requestChange(actor, currentPassword, ip) {
    if (!await allow('change-send', ip, actor.id, 5)) throw throttled();
    const account = await repository.byId(actor.id);
    checkActor(account, actor);
    if (typeof currentPassword !== 'string' || !await account.matchesPassword(currentPassword)) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'The current password is incorrect.');
    }
    requireDelivery(account.email);
    if (!mail.enqueue(account.state, 'change', now())) throw throttled();
    if (!await account.commit()) throw conflict();
  }

  async function verify(purpose, { email, code } = {}, actor, ip) {
    const invite = purpose === 'invite';
    const invalid = invite ? () => new HttpError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password') : invalidCode;
    const identity = actor ? actor.id : normalizeEmail(typeof email === 'string' ? email : '');
    if (!await allow(purpose + '-verify', ip, identity, attempts * 2)) throw invalid();
    const account = actor ? await repository.byId(actor.id) : await repository.byEmail(identity);
    if (actor) checkActor(account, actor);
    const proof = account?.state.proofs[purpose];
    if (!account || account.isBlocked || account.pending !== invite || !proof || proof.grant ||
        proof.expiresAt <= now() || proof.attempts >= attempts) throw invalid();

    if (typeof code !== 'string' || !mail.matches(proof.digest, account.id, account.email, purpose, proof.generation, code)) {
      proof.attempts++;
      await account.commit();
      throw invalid();
    }
    const grant = account.id + '.' + randomBytes(32).toString('hex');
    proof.grant = mail.digest('grant', account.email, account.version, purpose, grant);
    proof.grantExpiresAt = now() + grantMinutes * MS_PER_MINUTE;
    if (!await account.commit()) throw invalid();
    return { grant };
  }

  async function complete(purpose, { grant, newPassword } = {}, actor) {
    if (typeof grant !== 'string' || !/^[a-f0-9]{24}\.[a-f0-9]{64}$/.test(grant)) throw invalidGrant();
    const account = await repository.byId(grant.split('.')[0]);
    if (actor) checkActor(account, actor);
    const proof = account?.state.proofs[purpose];
    if (!account || account.isBlocked || account.pending !== (purpose === 'invite') ||
        !proof?.grant || proof.grantExpiresAt <= now() ||
        !mail.matches(proof.grant, 'grant', account.email, account.version, purpose, grant)) throw invalidGrant();
    checkPassword(newPassword);
    if (Buffer.byteLength(newPassword) > 72) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Use at most 72 bytes for your password.');
    if (await account.matchesPassword(newPassword) || (purpose === 'invite' &&
        mail.matches(proof.digest, account.id, account.email, purpose, proof.generation, newPassword))) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Choose a different password.');
    }
    account.state.jobs = [];
    account.state.proofs = {};
    mail.enqueue(account.state, 'changed', now());
    if (!await account.commit(newPassword)) throw invalidGrant();
  }

  return { checkLoginLimit, invitation, resend, requestRecovery, requestChange, verify, complete, cooldown, digits };
}

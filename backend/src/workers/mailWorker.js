import { logger } from '../utils/logger.js';

const MS_PER_MINUTE = 60_000;

export function createMailWorker(repository, mail, settings, now = Date.now) {
  let timer;
  let running;

  async function settle(accountId, jobId, result) {
    // Retry only the local bookkeeping if another writer changed this admin.
    for (let attempt = 0; attempt < 3; attempt++) {
      const account = await repository.byId(accountId);
      const job = account?.state.jobs.find(item => item.id === jobId);
      if (!job || job.status !== 'sending') return;
      delete job.nextAt;
      job.status = result.status;
      if (result.messageId) job.messageId = result.messageId;
      if (result.status === 'retry') {
        const delay = Math.max(result.delayMs || 0, 1000 * 2 ** job.attempts);
        job.status = 'failed';
        if (job.attempts <= settings.retries && now() + delay < job.deadline) {
          job.status = 'queued';
          job.nextAt = now() + delay;
        }
      }
      if (['failed', 'queued'].includes(job.status)) delete account.state.proofs[job.purpose];
      if (await account.commit()) return;
    }
  }

  async function runOnce() {
    const time = now();
    const account = await repository.nextDue(time);
    if (!account) return false;
    const job = account.state.jobs.find(item => item.nextAt <= time);
    if (!job) return false;

    // A worker crash after dispatch leaves an uncertain outcome. Never replay that credential.
    if (job.status === 'sending') {
      await settle(account.id, job.id, { status: 'unknown' });
      return true;
    }
    const otp = ['forgot', 'change'].includes(job.purpose);
    job.deadline = job.createdAt + (otp ? settings.otpMinutes * MS_PER_MINUTE : 60 * MS_PER_MINUTE);
    if (job.mode !== settings.mode || job.deadline <= time || account.isBlocked ||
        account.pending !== (job.purpose === 'invite')) {
      job.status = 'failed';
      delete job.nextAt;
      await account.commit();
      return true;
    }

    job.attempts++;
    job.status = 'sending';
    job.nextAt = time + settings.timeout + MS_PER_MINUTE;
    const value = mail.issue(account, job, time);
    if (!await account.commit()) return true;
    const result = await mail.send(account, job, value);
    await settle(account.id, job.id, result);
    if (result.reason === 'ip_blocked') logger.warn('Mail provider blocked the server IP');
    else if (['failed', 'unknown'].includes(result.status)) logger.warn('Admin mail delivery requires attention');
    return true;
  }

  async function drain() {
    try {
      for (let i = 0; timer && i < 20; i++) {
        if (!await runOnce()) break;
      }
    } catch {
      logger.error('Admin mail processing failed');
    }
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => {
      running ??= drain().finally(() => { running = undefined; });
    }, 1500);
    timer.unref();
  }

  async function stop() {
    clearInterval(timer);
    timer = undefined;
    await running;
  }

  return { runOnce, start, stop };
}

import { setTimeout as delay } from 'node:timers/promises';
import { HTTP_STATUS } from '../constants/statusCodes.js';

export function passwordController(service) {
  function queued(res) {
    res.status(HTTP_STATUS.ACCEPTED).json({
      success: true, message: 'If eligible, a code will be sent to the registered email.',
      cooldown: service.cooldown, digits: service.digits
    });
  }

  const verify = purpose => async (req, res) => {
    const proof = await service.verify(purpose, req.body, req.user, req.ip);
    res.json({ success: true, ...proof });
  };

  const complete = purpose => async (req, res) => {
    await service.complete(purpose, req.body, req.user);
    res.json({ success: true, message: 'Password saved. Please sign in again.' });
  };

  return {
    async resend(req, res) {
      await service.resend(req.params.id, req.ip);
      res.status(HTTP_STATUS.ACCEPTED).json({ success: true, message: 'Invitation queued.' });
    },
    async forgot(req, res) {
      // Keep ordinary database latency differences out of public recovery responses.
      await Promise.all([service.requestRecovery(req.body?.email, req.ip), delay(250)]);
      queued(res);
    },
    async change(req, res) {
      await service.requestChange(req.user, req.body?.currentPassword, req.ip);
      queued(res);
    },
    verifyForgot: verify('forgot'), verifyChange: verify('change'),
    completeForgot: complete('forgot'), completeChange: complete('change'), setup: complete('invite')
  };
}

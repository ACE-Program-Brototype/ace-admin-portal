import { Admin } from '../models/Admin.js';
import { PasswordLimit } from '../models/PasswordLimit.js';

async function prepare(query) {
  const document = await Admin.findOne(query).select('+security +sessionVersion +password');
  if (!document) return null;
  const { _id, email, name, accountStatus, isBlocked, sessionVersion } = document;
  // Mongoose omits empty nested objects when saving documents.
  const state = { jobs: [], proofs: {}, ...document.security };
  return {
    id: String(_id), email, name, isBlocked, version: sessionVersion,
    pending: accountStatus === 'pending', state,
    matchesPassword: value => document.comparePassword(value),
    async commit(newPassword) {
      if (newPassword) {
        document.password = newPassword;
        document.accountStatus = 'active';
        document.sessionVersion += 1;
      }
      document.invitationStatus = state.jobs.find(job => job.purpose === 'invite')?.status;
      document.security = state;
      document.markModified('security');
      try {
        // The version check and password hashing hook both run on this document save.
        await document.save();
        return true;
      } catch (error) {
        if (error.name === 'VersionError' || error.name === 'DocumentNotFoundError') return false;
        throw error;
      }
    }
  };
}

export const credentialRepository = {
  byId: id => prepare({ _id: id }),
  byEmail: email => prepare({ email }),
  nextDue: now => prepare({ isBlocked: { $ne: true }, 'security.jobs.nextAt': { $lte: now } }),
  async takeAttempt(key, expiresAt, maximum) {
    const result = await PasswordLimit.findOneAndUpdate({ _id: key }, {
      $inc: { count: 1 }, $setOnInsert: { expiresAt }
    }, { upsert: true, returnDocument: 'after' });
    return result.count <= maximum;
  }
};

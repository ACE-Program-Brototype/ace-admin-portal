import { Admin } from '../models/Admin.js';

function snapshot(document) {
  if (!document) return null;
  const { password, ...account } = document.toObject();
  return account;
}

export const adminRepository = {
  async findForLogin(email) {
    const document = await Admin.findOne({ email }).select('+password');
    if (!document) return null;
    return { account: snapshot(document), matchesPassword: value => document.comparePassword(value) };
  },
  async findById(id) {
    return snapshot(await Admin.findById(id));
  }
};

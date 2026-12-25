import { Admin } from '../models/Admin.js';

function snapshot(document) {
  if (!document) return null;
  const account = document.toObject();
  delete account.password;
  delete account.security;
  delete account.sessionVersion;
  return account;
}

export const adminRepository = {
  async findByEmail(email) {
    return snapshot(await Admin.findOne({ email }));
  },
  count: () => Admin.countDocuments().exec(),
  async findForLogin(email) {
    const document = await Admin.findOne({ email }).select('+password +sessionVersion');
    if (!document) return null;
    return { account: snapshot(document), version: document.sessionVersion, matchesPassword: value => document.comparePassword(value) };
  },
  async findSession(id) {
    const document = await Admin.findById(id).select('+sessionVersion');
    return document && { ...snapshot(document), version: document.sessionVersion };
  },
  async findById(id) {
    return snapshot(await Admin.findById(id));
  },
  async listManaged({ page, limit, status, search, sort }, root) {
    const filter = { isSuperAdmin: { $ne: true }, email: { $ne: root } };
    if (status === 'active' || status === 'pending') {
      filter.isBlocked = { $ne: true };
      filter.accountStatus = status === 'active' ? { $ne: 'pending' } : 'pending';
    }
    if (status === 'blocked') filter.isBlocked = true;
    if (search) {
      const pattern = new RegExp(search, 'i');
      filter.$or = ['name', 'email', 'phone', 'role'].map(field => ({ [field]: pattern }));
    }
    const [total, rows] = await Promise.all([
      Admin.countDocuments(filter),
      Admin.find(filter).sort(sort).skip((page - 1) * limit).limit(limit)
    ]);
    return { total, data: rows.map(snapshot) };
  },
  async emailExists(email, excludingId) {
    const query = excludingId ? { email, _id: { $ne: excludingId } } : { email };
    return Boolean(await Admin.exists(query));
  },
  async create(fields) {
    return snapshot(await Admin.create(fields));
  },
  async prepareEdit(id) {
    const document = await Admin.findById(id);
    if (!document) return null;
    return {
      account: snapshot(document),
      async commit(changes) {
        if (changes.isBlocked === true && !document.isBlocked) {
          document.$inc('sessionVersion', 1);
          document.set('security', undefined);
          document.markModified('security');
          if (document.accountStatus === 'pending') document.invitationStatus = 'failed';
        }
        document.set(changes);
        return snapshot(await document.save());
      }
    };
  },
  deleteById: id => Admin.deleteOne({ _id: id }).exec()
};

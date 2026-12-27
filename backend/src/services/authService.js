import { HttpError } from '../utils/http.js';

export function createAuthService(admins, tokens, access, passwords) {
  function profile(account) {
    const { _id, email, name, role, phone, isBlocked } = account;
    return { id: _id, email, name, role, phone: phone || '',
      isSuperAdmin: access.isSuperAdmin(account), isBlocked: Boolean(isBlocked) };
  }

  async function login({ email, password } = {}, ip) {
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      throw new HttpError(400, 'Please provide both email and password');
    }
    const identity = email.trim().toLowerCase();
    await passwords.checkLoginLimit(identity, ip);
    const record = await admins.findForLogin(identity);
    if (record?.account.accountStatus === 'pending') {
      const setup = await passwords.verify('invite', { email, code: password }, null, ip);
      return { nextStep: 'SET_PASSWORD', ...setup };
    }
    if (!record || !await record.matchesPassword(password)) {
      throw new HttpError(401, 'Invalid email or password');
    }
    if (record.account.isBlocked) {
      throw new HttpError(403, 'Your administrator account has been blocked. Please contact the Super Administrator.');
    }
    const data = profile(record.account);
    const { id, role, isSuperAdmin } = data;
    const token = tokens.sign({ id, email: data.email, role, isSuperAdmin, version: record.version ?? 0 });
    return { token, data };
  }

  async function authenticate(token) {
    if (!token) throw new HttpError(401, 'Access denied. No authentication token provided.');
    let claims;
    try {
      claims = tokens.verify(token);
    } catch {
      throw new HttpError(401, 'Invalid or expired authentication token.');
    }
    // A repository outage must not be treated as an expired login.
    const account = await admins.findSession(claims.id);
    if (!account) throw new HttpError(401, 'Invalid token: Admin account does not exist.');
    if (account.isBlocked) throw new HttpError(403, 'Your administrator account has been blocked.');
    if (account.accountStatus === 'pending' || (claims.version ?? 0) !== account.version) {
      throw new HttpError(401, 'Please sign in again.');
    }
    return { ...account, id: String(account._id) };
  }

  async function getProfile(id) {
    const account = await admins.findById(id);
    if (!account) throw new HttpError(404, 'Admin account not found');
    return profile(account);
  }

  return { login, authenticate, getProfile };
}

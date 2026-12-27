import { assertId, HttpError } from '../utils/http.js';
import { normalizeEmail, parseAdminList } from '../validators/admin.js';

function rejectCredentialFields(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      ['name', 'phone', 'email', 'role'].some(key => input[key] !== undefined && typeof input[key] !== 'string')) {
    throw new HttpError(400, 'Invalid administrator details.');
  }
  if (['password', 'security', 'sessionVersion', 'invitationStatus', 'accountStatus', 'isSuperAdmin']
    .some(key => Object.hasOwn(input, key))) {
    throw new HttpError(400, 'Passwords and account access cannot be set here.');
  }
  if (typeof input.role === 'string' && input.role.trim().toLowerCase() === 'superadmin') {
    throw new HttpError(400, 'Reserved administrator role.');
  }
}

function validateId(id) {
  assertId(id, 'Invalid administrator ID format');
}

function requireAccount(account) {
  if (!account) throw new HttpError(404, 'Administrator not found');
  return account;
}

function preventSelf(actor, id, action) {
  if (actor.id === id.toLowerCase()) {
    throw new HttpError(400, 'You cannot ' + action + ' your own administrator account.');
  }
}

export function createAdminService(admins, access, passwords) {
  async function listAdmins(query) {
    const criteria = parseAdminList(query);
    const { total, data } = await admins.listManaged(criteria, access.root);
    return { count: data.length, total, page: criteria.page, pages: Math.ceil(total / criteria.limit) || 1, data };
  }

  async function createAdmin(input) {
    rejectCredentialFields(input);
    const { name, email, phone, role } = input;
    if (!name?.trim()) throw new HttpError(400, 'Full name is required');
    const normalized = normalizeEmail(email);
    if (normalized === access.root) throw new HttpError(409, 'Reserved administrator email.');
    if (await admins.emailExists(normalized)) {
      throw new HttpError(409, 'An administrator with email "' + normalized + '" already exists');
    }
    return admins.create({
      name: name.trim(), email: normalized, phone: phone?.trim() || '', ...passwords.invitation(normalized),
      role: (typeof role === 'string' && role.trim()) || 'Admin', isSuperAdmin: false, isBlocked: false
    });
  }

  async function getAdmin(id) {
    validateId(id);
    return requireAccount(await admins.findById(id));
  }

  async function updateAdmin(actor, id, input) {
    rejectCredentialFields(input);
    const { name, email, phone, role, isBlocked } = input;
    validateId(id);
    const edit = requireAccount(await admins.prepareEdit(id));
    if (isBlocked === true) {
      preventSelf(actor, id, 'block');
      if (access.protectedAccount(edit.account)) {
        throw new HttpError(400, 'The root system administrator cannot be blocked.');
      }
    }
    const changes = {};
    if (name?.trim()) changes.name = name.trim();
    if (email !== undefined && (typeof email !== 'string' || email.trim().toLowerCase() !== edit.account.email)) {
      throw new HttpError(400, 'The registered email cannot be changed here.');
    }
    if (phone !== undefined) changes.phone = phone.trim();
    if (typeof role === 'string' && role.trim()) changes.role = role.trim();
    if (typeof isBlocked === 'boolean') changes.isBlocked = isBlocked;
    return edit.commit(changes);
  }

  async function setBlocked(actor, id, requested) {
    validateId(id);
    preventSelf(actor, id, 'block');
    const edit = requireAccount(await admins.prepareEdit(id));
    if (access.protectedAccount(edit.account)) {
      throw new HttpError(400, 'The root system administrator cannot be blocked.');
    }
    const isBlocked = typeof requested === 'boolean' ? requested : !edit.account.isBlocked;
    return edit.commit({ isBlocked });
  }

  async function deleteAdmin(actor, id) {
    validateId(id);
    preventSelf(actor, id, 'delete');
    const account = requireAccount(await admins.findById(id));
    if (access.protectedAccount(account)) {
      throw new HttpError(400, 'The root system administrator cannot be deleted.');
    }
    await admins.deleteById(id);
    return account;
  }

  return { listAdmins, createAdmin, getAdmin, updateAdmin, setBlocked, deleteAdmin };
}

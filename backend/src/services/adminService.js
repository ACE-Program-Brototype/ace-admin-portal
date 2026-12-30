import { assertId, HttpError } from '../utils/http.js';
import { HTTP_STATUS } from '../constants/statusCodes.js';
import { checkPassword, normalizeEmail, parseAdminList } from '../validators/admin.js';

function validateId(id) {
  assertId(id, 'Invalid administrator ID format');
}

function requireAccount(account) {
  if (!account) throw new HttpError(HTTP_STATUS.NOT_FOUND, 'Administrator not found');
  return account;
}

function preventSelf(actor, id, action) {
  if (actor.id === id.toLowerCase()) {
    throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'You cannot ' + action + ' your own administrator account.');
  }
}

export function createAdminService(admins, access) {
  async function listAdmins(query) {
    const criteria = parseAdminList(query);
    const { total, data } = await admins.listManaged(criteria, access.root);
    return { count: data.length, total, page: criteria.page, pages: Math.ceil(total / criteria.limit) || 1, data };
  }

  async function createAdmin({ name, email, phone, password, role }) {
    if (!name?.trim()) throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'Full name is required');
    const normalized = normalizeEmail(email);
    checkPassword(password);
    if (await admins.emailExists(normalized)) {
      throw new HttpError(HTTP_STATUS.CONFLICT, 'An administrator with email "' + normalized + '" already exists');
    }
    return admins.create({
      name: name.trim(), email: normalized, phone: phone?.trim() || '', password,
      role: (typeof role === 'string' && role.trim()) || 'Admin', isSuperAdmin: false, isBlocked: false
    });
  }

  async function getAdmin(id) {
    validateId(id);
    return requireAccount(await admins.findById(id));
  }

  async function updateAdmin(actor, id, { name, email, phone, role, password, isBlocked }) {
    validateId(id);
    const edit = requireAccount(await admins.prepareEdit(id));
    if (isBlocked === true) preventSelf(actor, id, 'block');
    const changes = {};
    if (name?.trim()) changes.name = name.trim();
    if (email?.trim()) {
      const normalized = normalizeEmail(email);
      if (normalized !== edit.account.email) {
        if (await admins.emailExists(normalized, id)) {
          throw new HttpError(HTTP_STATUS.CONFLICT, 'Email "' + normalized + '" is already in use by another account');
        }
        changes.email = normalized;
      }
    }
    if (phone !== undefined) changes.phone = phone.trim();
    if (typeof role === 'string' && role.trim()) changes.role = role.trim();
    if (typeof password === 'string' && password.trim()) {
      checkPassword(password);
      changes.password = password;
    }
    if (typeof isBlocked === 'boolean') changes.isBlocked = isBlocked;
    return edit.commit(changes);
  }

  async function setBlocked(actor, id, requested) {
    validateId(id);
    preventSelf(actor, id, 'block');
    const edit = requireAccount(await admins.prepareEdit(id));
    if (access.protectedAccount(edit.account)) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'The root system administrator cannot be blocked.');
    }
    const isBlocked = typeof requested === 'boolean' ? requested : !edit.account.isBlocked;
    return edit.commit({ isBlocked });
  }

  async function deleteAdmin(actor, id) {
    validateId(id);
    preventSelf(actor, id, 'delete');
    const account = requireAccount(await admins.findById(id));
    if (access.protectedAccount(account)) {
      throw new HttpError(HTTP_STATUS.BAD_REQUEST, 'The root system administrator cannot be deleted.');
    }
    await admins.deleteById(id);
    return account;
  }

  return { listAdmins, createAdmin, getAdmin, updateAdmin, setBlocked, deleteAdmin };
}

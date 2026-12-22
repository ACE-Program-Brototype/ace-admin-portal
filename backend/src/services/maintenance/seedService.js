import { randomUUID } from 'node:crypto';

const rootRole = 'Super Administrator';

export async function ensureRootAdmin(admins, { email, name, password, phone }) {
  const account = await admins.findByEmail(email);
  if (!account) {
    if (!password || !name?.trim()) throw new Error('New root account requires ADMIN_NAME and ADMIN_PASSWORD');
    await admins.create({ email, name, password, phone, isSuperAdmin: true, role: rootRole });
    return { created: true, updated: false };
  }
  const changes = {};
  if (!account.isSuperAdmin) changes.isSuperAdmin = true;
  if (account.role !== rootRole) changes.role = rootRole;
  if (!account.phone && phone) changes.phone = phone;
  const updated = Object.keys(changes).length > 0;
  if (updated) {
    const edit = await admins.prepareEdit(account._id);
    await edit.commit(changes);
  }
  return { created: false, updated };
}

async function ensureSampleAdmins(admins) {
  const roles = ['Community Manager', 'Operations Lead', 'Admissions Officer'];
  for (const [index, role] of roles.entries()) {
    const email = 'fixture-' + index + '@example.test';
    if (!await admins.emailExists(email)) {
      await admins.create({ name: role, email, role, password: randomUUID() + '!aB1' });
    }
  }
}

function sampleSubmission(index, now) {
  const student = index % 2 === 0;
  const sheetSyncStatus = ['synced', 'pending', 'failed'][index % 3];
  const createdAt = new Date(now.getTime() - index * 25 * 3600000);
  return {
    name: 'Example Applicant ' + index, email: 'applicant-' + index + '@example.test',
    phone: '000000' + String(index).padStart(4, '0'),
    isBrototypeStudent: student ? 'yes' : 'no', batchNumber: student ? 'TEST' + index : '',
    domain: student ? 'MERN' : '', message: 'Sample enquiry', sheetSyncStatus,
    sheetSyncAttempts: sheetSyncStatus === 'pending' ? 0 : 1,
    sheetSyncError: sheetSyncStatus === 'failed' ? 'Sample failure' : null,
    sheetSyncedAt: sheetSyncStatus === 'synced' ? new Date(createdAt.getTime() + 15000) : null,
    createdAt, updatedAt: createdAt
  };
}

async function seedSubmissions(contacts, now) {
  let inserted = 0;
  const count = 32;
  for (let index = 0; index < count; index++) {
    const fields = sampleSubmission(index, now);
    if (await contacts.findDuplicate(fields.email, fields.phone)) continue;
    await contacts.createSubmission(fields);
    inserted++;
  }
  return { inserted, skipped: count - inserted };
}

export async function seedDatabase({ admins, contacts, maintenance }, { root, clean, apply }, now = new Date()) {
  if (clean && !apply) return { preview: true, ...await maintenance.summarizeSeed() };
  await ensureRootAdmin(admins, root);
  await ensureSampleAdmins(admins);
  if (clean) await maintenance.clearContacts();
  const counts = await seedSubmissions(contacts, now);
  return {
    success: true, admins: await admins.count(), ...counts, submissions: await maintenance.summarizeSeed()
  };
}

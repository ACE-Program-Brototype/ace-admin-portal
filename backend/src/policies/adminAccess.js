export function adminAccess(root) {
  const protectedAccount = admin => admin.isSuperAdmin === true || admin.email.toLowerCase() === root;
  return {
    root,
    protectedAccount,
    isSuperAdmin: admin => protectedAccount(admin) || admin.role === 'superadmin'
  };
}

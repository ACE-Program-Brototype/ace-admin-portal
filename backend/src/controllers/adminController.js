import { HTTP_STATUS } from '../constants/statusCodes.js';

function summary({ _id, name, email, phone, role, isBlocked }) {
  return { id: _id, _id, name, email, phone, role, isBlocked: Boolean(isBlocked) };
}

export function adminController(service) {
  return {
    async getAdmins(req, res) {
      res.json({ success: true, ...await service.listAdmins(req.query) });
    },
    async createAdmin(req, res) {
      const admin = await service.createAdmin(req.body);
      res.status(HTTP_STATUS.CREATED).json({
        success: true, message: 'Administrator created successfully',
        data: { ...summary(admin), accountStatus: admin.accountStatus, invitationStatus: admin.invitationStatus,
          isSuperAdmin: false, createdAt: admin.createdAt }
      });
    },
    async getAdminById(req, res) {
      res.json({ success: true, data: await service.getAdmin(req.params.id) });
    },
    async updateAdmin(req, res) {
      const admin = await service.updateAdmin(req.user, req.params.id, req.body);
      res.json({
        success: true, message: 'Administrator updated successfully',
        data: { ...summary(admin), isSuperAdmin: Boolean(admin.isSuperAdmin), updatedAt: admin.updatedAt }
      });
    },
    async toggleBlockAdmin(req, res) {
      const admin = await service.setBlocked(req.user, req.params.id, req.body?.isBlocked);
      const action = admin.isBlocked ? 'blocked' : 'unblocked';
      res.json({ success: true, message: 'Administrator "' + admin.name + '" has been ' + action + ' successfully.',
        data: summary(admin) });
    },
    async deleteAdmin(req, res) {
      const admin = await service.deleteAdmin(req.user, req.params.id);
      res.json({ success: true, message: 'Administrator "' + admin.name + '" deleted successfully.' });
    }
  };
}

export function authController(auth) {
  return {
    async login(req, res) {
      res.json({ success: true, message: 'Login successful', ...await auth.login(req.body) });
    },
    async getMe(req, res) {
      res.json({ success: true, data: await auth.getProfile(req.user.id) });
    }
  };
}

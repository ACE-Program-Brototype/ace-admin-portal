export function authController(auth) {
  return {
    async login(req, res) {
      const result = await auth.login(req.body, req.ip);
      res.set('Cache-Control', 'no-store');
      res.json({ success: true, message: result.nextStep ? 'Password setup required' : 'Login successful', ...result });
    },
    async getMe(req, res) {
      const profile = await auth.getProfile(req.user.id);
      res.json({ success: true, data: profile });
    }
  };
}

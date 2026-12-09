import { credentials } from '../../utils/validation.js';
export function authController(service) {
  return {
    register: async (req, res) => res.status(201).json({ data: await service.register(credentials(req.body, true)) }),
    login: async (req, res) => res.json({ data: await service.login(credentials(req.body)) }),
    me: (req, res) => res.json({ data: req.user })
  };
}

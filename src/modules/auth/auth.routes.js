import { Router } from 'express';
import { authService } from './auth.service.js';
import { authController } from './auth.controller.js';
export function authRoutes(pool, config, requireAuth) {
  const router = Router(), controller = authController(authService(pool, config));
  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.get('/me', requireAuth, controller.me);
  return router;
}

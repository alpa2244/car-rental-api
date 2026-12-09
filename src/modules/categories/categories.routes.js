import { Router } from 'express';
import { requireRole } from '../../middleware/auth.js';
import { categoriesService } from './categories.service.js';
import { categoriesController } from './categories.controller.js';
export function categoriesRoutes(pool, auth) {
  const router = Router(), c = categoriesController(categoriesService(pool));
  router.get('/', c.list); router.get('/:id', c.get);
  router.post('/', auth, requireRole('admin'), c.create);
  return router;
}

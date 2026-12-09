import { Router } from 'express';
import { requireRole } from '../../middleware/auth.js';
import { carsService } from './cars.service.js';
import { carsController } from './cars.controller.js';
export function carsRoutes(pool, auth) {
  const router = Router(), c = carsController(carsService(pool));
  router.get('/', c.list); router.get('/:id', c.get);
  router.post('/', auth, requireRole('admin'), c.create);
  router.patch('/:id', auth, requireRole('admin'), c.update);
  router.delete('/:id', auth, requireRole('admin'), c.remove);
  return router;
}

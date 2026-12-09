import { Router } from 'express';
import { rentalsService } from './rentals.service.js';
import { rentalsController } from './rentals.controller.js';
export function rentalsRoutes(pool, auth) {
  const router = Router(), c = rentalsController(rentalsService(pool));
  router.use(auth);
  router.get('/', c.list); router.get('/:id', c.get);
  router.post('/', c.create); router.patch('/:id', c.update);
  return router;
}

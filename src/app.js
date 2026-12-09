import express from 'express';
import { authMiddleware } from './middleware/auth.js';
import { errorHandler } from './middleware/error-handler.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { categoriesRoutes } from './modules/categories/categories.routes.js';
import { carsRoutes } from './modules/cars/cars.routes.js';
import { rentalsRoutes } from './modules/rentals/rentals.routes.js';
import { HttpError } from './utils/errors.js';

export function createApp(pool, config) {
  const app = express(), auth = authMiddleware(pool, config);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    if (['POST', 'PATCH'].includes(req.method) && !req.is('application/json')) throw new HttpError(415, 'Используйте Content-Type: application/json');
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  app.use('/api/auth', authRoutes(pool, config, auth));
  app.use('/api/categories', categoriesRoutes(pool, auth));
  app.use('/api/cars', carsRoutes(pool, auth));
  app.use('/api/rentals', rentalsRoutes(pool, auth));
  app.use((req, res) => res.status(404).json({ error: { status: 404, message: 'Маршрут не найден' } }));
  app.use(errorHandler);
  return app;
}

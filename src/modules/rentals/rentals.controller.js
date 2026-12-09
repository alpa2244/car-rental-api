import { object, integer, period, id, pagination, choice } from '../../utils/validation.js';
export function rentalsController(service) {
  return {
    list: async (req, res) => res.json({ data: await service.list(req.user, pagination(req.query)) }),
    get: async (req, res) => res.json({ data: await service.get(id(req.params.id), req.user) }),
    create: async (req, res) => {
      object(req.body, ['carId', 'startDate', 'endDate']);
      const carId = integer(req.body.carId, 'carId');
      const days = period(req.body.startDate, req.body.endDate);
      res.status(201).json({ data: await service.create(req.user, { ...req.body, carId, days }) });
    },
    update: async (req, res) => {
      object(req.body, ['status']);
      res.json({ data: await service.update(id(req.params.id), req.user, choice(req.body.status, 'status', ['cancelled', 'completed'])) });
    }
  };
}

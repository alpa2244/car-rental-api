import { id, pagination } from '../../utils/validation.js';
import { carInput } from './cars.validation.js';
export function carsController(service) {
  return {
    list: async (req, res) => { const page = pagination(req.query, ['categoryId']); res.json({ data: await service.list({ ...page, categoryId: req.query.categoryId === undefined ? undefined : id(req.query.categoryId) }) }); },
    get: async (req, res) => res.json({ data: await service.get(id(req.params.id)) }),
    create: async (req, res) => res.status(201).json({ data: await service.create(carInput(req.body)) }),
    update: async (req, res) => res.json({ data: await service.update(id(req.params.id), carInput(req.body, true)) }),
    remove: async (req, res) => { await service.remove(id(req.params.id)); res.status(204).end(); }
  };
}

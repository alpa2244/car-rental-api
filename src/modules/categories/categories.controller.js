import { id, object, text, pagination } from '../../utils/validation.js';
export function categoriesController(service) {
  return {
    list: async (req, res) => res.json({ data: await service.list(pagination(req.query)) }),
    get: async (req, res) => res.json({ data: await service.get(id(req.params.id)) }),
    create: async (req, res) => { object(req.body, ['name']); res.status(201).json({ data: await service.create(text(req.body.name, 'name', 1, 80)) }); }
  };
}

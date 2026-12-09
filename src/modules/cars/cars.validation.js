import { object, text, integer, choice, fail } from '../../utils/validation.js';
const fields = ['categoryId', 'brand', 'model', 'plateNumber', 'year', 'dailyRate', 'status'];
export function carInput(body, partial = false) {
  object(body, fields, partial ? [] : fields.filter(x => x !== 'status'));
  if (!Object.keys(body).length) fail('Укажите хотя бы одно поле');
  const result = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === 'categoryId') result[key] = integer(value, key);
    else if (key === 'year') result[key] = integer(value, key, 1950, new Date().getUTCFullYear() + 1);
    else if (key === 'dailyRate') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 1 || value > 10000000 || Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) fail('dailyRate: число от 1 до 10000000, до двух знаков после точки');
      result[key] = value;
    } else if (key === 'status') result[key] = choice(value, key, ['available', 'maintenance']);
    else result[key] = text(value, key, 1, key === 'plateNumber' ? 20 : 80);
  }
  return result;
}

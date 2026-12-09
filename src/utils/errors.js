export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function requireRow(result, message = 'Запись не найдена') {
  if (!result.rows[0]) throw new HttpError(404, message);
  return result.rows[0];
}

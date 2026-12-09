import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../../src/utils/password.js';
test('пароли: случайная соль, проверка и отказ для повреждённого хеша', async () => {
  const a = await hashPassword('Test-password-123'), b = await hashPassword('Test-password-123');
  assert.notEqual(a, b);
  assert(!a.includes('Test-password-123'));
  assert(await verifyPassword('Test-password-123', a));
  assert.equal(await verifyPassword('wrong-password', a), false);
  assert.equal(await verifyPassword('anything', 'broken'), false);
});

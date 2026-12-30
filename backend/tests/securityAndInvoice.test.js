import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeRegex } from '../src/controllers/invoiceController.js';
import { getJwtSecret } from '../src/config/jwt.js';
import { isSuperAdminBusiness } from '../src/middleware/subscription.js';

test('escapeRegex neutralizes regex metacharacters', () => {
  assert.equal(escapeRegex('a+b*(c)?[0]'), 'a\\+b\\*\\(c\\)\\?\\[0\\]');
  assert.equal(escapeRegex('INV-001'), 'INV-001');
});

test('getJwtSecret enforces env secret in production', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;

  process.env.NODE_ENV = 'development';
  delete process.env.JWT_SECRET;
  assert.ok(getJwtSecret().length >= 16);

  process.env.NODE_ENV = 'production';
  delete process.env.JWT_SECRET;
  assert.throws(() => getJwtSecret(), /FATAL: JWT_SECRET/);

  process.env.JWT_SECRET = 'super_secure_production_secret_2026';
  assert.equal(getJwtSecret(), 'super_secure_production_secret_2026');

  process.env.NODE_ENV = prevEnv;
  if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
  else delete process.env.JWT_SECRET;
});

test('isSuperAdminBusiness identifies super admin by role or configured email', () => {
  assert.equal(isSuperAdminBusiness({ role: 'SUPER_ADMIN', email: 'any@test.com' }), true);
  assert.equal(isSuperAdminBusiness({ role: 'BUSINESS', email: 'enquiries.vndmedia@gmail.com' }), true);
  assert.equal(isSuperAdminBusiness({ role: 'BUSINESS', email: 'shop@gmail.com' }), false);
});

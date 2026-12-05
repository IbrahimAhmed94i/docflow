import { describe, expect, it } from 'vitest';
import { UsersPolicy } from './users.policy.js';
import type { AuthUser } from '../auth/auth.types.js';

const userWith = (role: AuthUser['role']): AuthUser => ({
  id: 'u1',
  email: 'u1@example.com',
  name: 'User One',
  role,
});

describe('UsersPolicy', () => {
  const policy = new UsersPolicy();

  it('lets admins list users and change roles', () => {
    expect(policy.list(userWith('ADMIN'))).toBe(true);
    expect(policy.changeRole(userWith('ADMIN'))).toBe(true);
  });

  it.each(['EMPLOYEE', 'REVIEWER', 'MANAGER'] as const)(
    'denies a %s',
    (role) => {
      expect(policy.list(userWith(role))).toBe(false);
      expect(policy.changeRole(userWith(role))).toBe(false);
    },
  );

  it('denies guests', () => {
    expect(policy.list(null)).toBe(false);
    expect(policy.changeRole(null)).toBe(false);
  });
});

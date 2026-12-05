import { PasswordHasher } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';
import { CredentialsService } from './credentials.service.js';
import type { UsersRepository } from '../users/users.repository.js';
import type { AuthUser } from './auth.types.js';

const alice: AuthUser = {
  id: 'u1',
  email: 'alice@example.com',
  name: 'Alice',
  role: 'EMPLOYEE',
};

function setup() {
  // A low cost keeps the tests fast; production uses the default.
  const hasher = new PasswordHasher({ logN: 10 });
  const users = {
    create: vi.fn(),
    findCredentials: vi.fn(),
    updatePasswordHash: vi.fn(),
  };
  const service = new CredentialsService(
    users as unknown as UsersRepository,
    hasher,
  );
  return { hasher, users, service };
}

describe('CredentialsService', () => {
  it('stores a hash, never the plain password', async () => {
    const { users, service } = setup();
    users.create.mockResolvedValue(alice);
    await service.register(alice.email, alice.name, 'password123');
    const storedHash = users.create.mock.calls[0][2] as string;
    expect(storedHash).toBeTruthy();
    expect(storedHash).not.toBe('password123');
  });

  it('returns the user when the password is right', async () => {
    const { hasher, users, service } = setup();
    users.findCredentials.mockResolvedValue({
      user: alice,
      passwordHash: await hasher.hash('password123'),
    });
    const result = await service.verify(alice.email, 'password123');
    expect(result).toEqual(alice);
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('returns null when the password is wrong', async () => {
    const { hasher, users, service } = setup();
    users.findCredentials.mockResolvedValue({
      user: alice,
      passwordHash: await hasher.hash('password123'),
    });
    expect(await service.verify(alice.email, 'wrong-password')).toBeNull();
  });

  it('returns null for an unknown email', async () => {
    const { users, service } = setup();
    users.findCredentials.mockResolvedValue(null);
    expect(await service.verify('x@example.com', 'password123')).toBeNull();
  });
});

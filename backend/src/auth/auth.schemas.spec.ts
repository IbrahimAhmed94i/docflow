import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth.schemas.js';

const valid = {
  email: 'alice@example.com',
  name: 'Alice',
  password: 'password123',
};

describe('registerSchema', () => {
  it('accepts a valid body', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it('trims and lowercases the email', () => {
    const result = registerSchema.parse({
      ...valid,
      email: '  Alice@Example.COM ',
    });
    expect(result.email).toBe('alice@example.com');
  });

  it('rejects an invalid email', () => {
    expect(
      registerSchema.safeParse({ ...valid, email: 'not-an-email' }).success,
    ).toBe(false);
  });

  it('rejects a password shorter than 8 characters', () => {
    expect(
      registerSchema.safeParse({ ...valid, password: 'short' }).success,
    ).toBe(false);
  });

  it('rejects an empty name', () => {
    expect(registerSchema.safeParse({ ...valid, name: '   ' }).success).toBe(
      false,
    );
  });

  it('never lets a client choose its own role', () => {
    const result = registerSchema.parse({ ...valid, role: 'ADMIN' });
    expect(result).not.toHaveProperty('role');
  });
});

describe('loginSchema', () => {
  it('accepts an email and a password', () => {
    expect(
      loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success,
    ).toBe(true);
  });

  it('rejects an empty password', () => {
    expect(
      loginSchema.safeParse({ email: 'a@b.com', password: '' }).success,
    ).toBe(false);
  });
});

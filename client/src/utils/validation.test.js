import { describe, it, expect } from 'vitest';
import { validateLogin } from './validation.js';

describe('validateLogin', () => {
  it('requires email and password', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    });
  });
  it('rejects a badly formatted email', () => {
    expect(validateLogin({ email: 'student-at-college', password: 'longenough' }).email).toMatch(/valid email/);
  });
  it('rejects a short password', () => {
    expect(validateLogin({ email: 'a@b.edu', password: 'short' }).password).toMatch(/at least 8/);
  });
  it('accepts valid input (spaces around email are ignored)', () => {
    expect(validateLogin({ email: '  a@b.edu ', password: 'longenough' })).toEqual({});
  });
});

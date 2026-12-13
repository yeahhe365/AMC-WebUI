// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isAllowedOrigin } from './cors';

describe('isAllowedOrigin', () => {
  it('matches an exact origin in the allowlist', () => {
    expect(isAllowedOrigin('https://app.example.com', ['https://app.example.com'])).toBe(true);
    expect(isAllowedOrigin('https://other.example.com', ['https://app.example.com'])).toBe(false);
  });

  it('matches any origin when the allowlist contains a wildcard', () => {
    expect(isAllowedOrigin('https://anything.example.com', ['*'])).toBe(true);
  });

  it('never matches without an origin or with an empty allowlist', () => {
    expect(isAllowedOrigin(undefined, ['https://app.example.com'])).toBe(false);
    expect(isAllowedOrigin('https://app.example.com', [])).toBe(false);
    expect(isAllowedOrigin(undefined, [])).toBe(false);
  });
});

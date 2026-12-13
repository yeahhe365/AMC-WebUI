// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildAccessCookieHeader, readCookieValue, timingSafeCookieEqual } from './accessCookie';

describe('timingSafeCookieEqual', () => {
  it('accepts the cookie value derived from the current password', () => {
    const header = buildAccessCookieHeader('secret-123', { secure: false, crossSite: false });
    const value = header?.split(';')[0].split('=')[1];

    expect(value).toBeTruthy();
    expect(timingSafeCookieEqual(value, 'secret-123')).toBe(true);
  });

  it('rejects forged values and mismatched passwords', () => {
    const header = buildAccessCookieHeader('secret-123', { secure: false, crossSite: false });
    const value = header?.split(';')[0].split('=')[1];

    expect(timingSafeCookieEqual('forged-value', 'secret-123')).toBe(false);
    expect(timingSafeCookieEqual(value, 'another-password')).toBe(false);
  });

  it('returns false without a presented value or without a password', () => {
    expect(timingSafeCookieEqual(undefined, 'secret-123')).toBe(false);
    expect(timingSafeCookieEqual('', 'secret-123')).toBe(false);
    expect(timingSafeCookieEqual('anything', undefined)).toBe(false);
    expect(timingSafeCookieEqual('anything', '')).toBe(false);
  });
});

describe('readCookieValue', () => {
  it('reads the named cookie out of a raw Cookie header', () => {
    expect(readCookieValue('other=1; amc_access=abc123; theme=dark', 'amc_access')).toBe('abc123');
    expect(readCookieValue('other=1', 'amc_access')).toBeUndefined();
    expect(readCookieValue(undefined, 'amc_access')).toBeUndefined();
  });
});

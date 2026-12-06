// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { AuthAttemptLimiter } from './authAttemptLimiter';

describe('AuthAttemptLimiter', () => {
  it('allows five failures and throttles the next verification for the remaining window', () => {
    const limiter = new AuthAttemptLimiter();
    const start = 1_000_000;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      limiter.recordFailure('192.0.2.10', start + attempt * 1000);
    }

    expect(limiter.getRetryAfterSeconds('192.0.2.10', start + 5000)).toBeGreaterThan(0);
    expect(limiter.getRetryAfterSeconds('192.0.2.11', start + 5000)).toBe(0);
  });

  it('expires a throttle window and clears it after successful verification', () => {
    const limiter = new AuthAttemptLimiter(2, 1000);
    limiter.recordFailure('192.0.2.10', 0);
    limiter.recordFailure('192.0.2.10', 100);
    expect(limiter.getRetryAfterSeconds('192.0.2.10', 200)).toBe(1);
    expect(limiter.getRetryAfterSeconds('192.0.2.10', 1000)).toBe(0);

    limiter.recordFailure('192.0.2.10', 1100);
    limiter.recordFailure('192.0.2.10', 1200);
    limiter.reset('192.0.2.10');
    expect(limiter.getRetryAfterSeconds('192.0.2.10', 1300)).toBe(0);
  });

  it('bounds memory by evicting the oldest tracked client', () => {
    const limiter = new AuthAttemptLimiter(1, 1000, 2);
    limiter.recordFailure('192.0.2.1', 0);
    limiter.recordFailure('192.0.2.2', 0);
    limiter.recordFailure('192.0.2.3', 0);

    expect(limiter.getRetryAfterSeconds('192.0.2.1', 1)).toBe(0);
    expect(limiter.getRetryAfterSeconds('192.0.2.2', 1)).toBe(1);
    expect(limiter.getRetryAfterSeconds('192.0.2.3', 1)).toBe(1);
  });
});

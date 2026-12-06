const DEFAULT_MAX_FAILURES = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_CLIENTS = 10_000;

interface AttemptRecord {
  failures: number;
  expiresAt: number;
}

/** In-memory throttle for repeated deployment-password verification failures. */
export class AuthAttemptLimiter {
  private readonly attempts = new Map<string, AttemptRecord>();

  constructor(
    private readonly maxFailures = DEFAULT_MAX_FAILURES,
    private readonly windowMs = DEFAULT_WINDOW_MS,
    private readonly maxTrackedClients = MAX_TRACKED_CLIENTS,
  ) {}

  getRetryAfterSeconds(clientAddress: string, now = Date.now()): number {
    const attempt = this.attempts.get(clientAddress);
    if (!attempt) return 0;
    if (attempt.expiresAt <= now) {
      this.attempts.delete(clientAddress);
      return 0;
    }
    if (attempt.failures < this.maxFailures) return 0;

    return Math.ceil((attempt.expiresAt - now) / 1000);
  }

  recordFailure(clientAddress: string, now = Date.now()): void {
    const existing = this.attempts.get(clientAddress);
    if (existing && existing.expiresAt > now) {
      existing.failures += 1;
      this.attempts.delete(clientAddress);
      this.attempts.set(clientAddress, existing);
      return;
    }

    if (existing) this.attempts.delete(clientAddress);
    if (this.attempts.size >= this.maxTrackedClients) {
      this.removeExpired(now);
      this.evictOldestIfFull();
    }
    this.attempts.set(clientAddress, { failures: 1, expiresAt: now + this.windowMs });
  }

  reset(clientAddress: string): void {
    this.attempts.delete(clientAddress);
  }

  private removeExpired(now: number): void {
    for (const [clientAddress, attempt] of this.attempts) {
      if (attempt.expiresAt <= now) this.attempts.delete(clientAddress);
    }
  }

  private evictOldestIfFull(): void {
    if (this.attempts.size < this.maxTrackedClients) return;
    const oldest = this.attempts.keys().next().value as string | undefined;
    if (oldest) this.attempts.delete(oldest);
  }
}

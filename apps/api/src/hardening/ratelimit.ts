// Rate limiter fixed-window murni (waktu disuntik -> dapat diuji).
export type RateOptions = { windowMs: number; limit: number };
export type RateDecision = { ok: boolean; remaining: number; retryAfterSec: number };

type Bucket = { count: number; reset: number };

export const createRateLimiter = (opts: RateOptions, now: () => number = Date.now) => {
  const buckets = new Map<string, Bucket>();

  const check = (key: string): RateDecision => {
    const t = now();
    let b = buckets.get(key);
    if (!b || b.reset <= t) {
      b = { count: 0, reset: t + opts.windowMs };
      buckets.set(key, b);
    }
    if (b.count >= opts.limit) {
      return { ok: false, remaining: 0, retryAfterSec: Math.ceil((b.reset - t) / 1000) };
    }
    b.count++;
    return { ok: true, remaining: opts.limit - b.count, retryAfterSec: 0 };
  };

  return {
    check,
    // bersihkan bucket kedaluwarsa (dipanggil berkala)
    sweep(): void {
      const t = now();
      for (const [k, b] of buckets) if (b.reset <= t) buckets.delete(k);
    },
  };
};
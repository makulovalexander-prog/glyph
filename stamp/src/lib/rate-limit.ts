/**
 * Sliding-window rate limiter.
 *
 * In-memory implementation: correct per-instance, which is enough for the MVP
 * on a single region. The HARD guarantees (replay protection, daily stamp
 * caps) are Postgres constraints and never depend on this — this layer only
 * dampens abuse and accidental hammering.
 *
 * Scale path: keep this exact signature and back it with Upstash Redis
 * (`@upstash/ratelimit`) once the app runs multi-instance/multi-region.
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 50_000;

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket) {
    // Crude memory bound: reset everything rather than grow unbounded.
    if (buckets.size >= MAX_BUCKETS) buckets.clear();
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  bucket.timestamps.push(now);
  return { ok: true, retryAfterSeconds: 0 };
}

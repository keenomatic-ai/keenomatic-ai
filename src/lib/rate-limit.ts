// ---------------------------------------------------------------------------
// Lightweight in-memory sliding-window rate limiter.
// Suitable for single-instance deployment. For multi-instance, swap to Redis.
// ---------------------------------------------------------------------------

interface RateLimitEntry {
  tokens: number;
  lastRefill: number;
}

const store = new Map<string, RateLimitEntry>();

// Periodic cleanup: remove entries older than 5 minutes to prevent memory leak
const CLEANUP_INTERVAL_MS = 5 * 60_000;
const MAX_ENTRY_AGE_MS = 5 * 60_000;

if (typeof globalThis !== "undefined") {
  const key = "__rateLimitCleanup";
  const g = globalThis as Record<string, unknown>;
  if (!g[key]) {
    g[key] = setInterval(() => {
      const cutoff = Date.now() - MAX_ENTRY_AGE_MS;
      for (const [k, v] of store) {
        if (v.lastRefill < cutoff) store.delete(k);
      }
    }, CLEANUP_INTERVAL_MS);

    // Ensure the timer doesn't prevent process exit
    if (typeof (g[key] as NodeJS.Timeout).unref === "function") {
      (g[key] as NodeJS.Timeout).unref();
    }
  }
}

export interface RateLimitConfig {
  maxTokens: number;
  windowMs: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  maxTokens: 10,
  windowMs: 60_000,
};

export function checkRateLimit(
  key: string,
  config: RateLimitConfig = DEFAULT_CONFIG
): { allowed: boolean; remaining: number; retryAfterMs: number } {
  const now = Date.now();
  let entry = store.get(key);

  if (!entry) {
    entry = { tokens: config.maxTokens, lastRefill: now };
    store.set(key, entry);
  }

  const elapsed = now - entry.lastRefill;
  const refillRate = config.maxTokens / config.windowMs;
  entry.tokens = Math.min(
    config.maxTokens,
    entry.tokens + elapsed * refillRate
  );
  entry.lastRefill = now;

  if (entry.tokens < 1) {
    const waitMs = Math.ceil((1 - entry.tokens) / refillRate);
    return { allowed: false, remaining: 0, retryAfterMs: waitMs };
  }

  entry.tokens -= 1;
  return {
    allowed: true,
    remaining: Math.floor(entry.tokens),
    retryAfterMs: 0,
  };
}

export const RATE_LIMITS = {
  auth: { maxTokens: 5, windowMs: 60_000 } satisfies RateLimitConfig,
  checkout: { maxTokens: 3, windowMs: 60_000 } satisfies RateLimitConfig,
  api: { maxTokens: 30, windowMs: 60_000 } satisfies RateLimitConfig,
} as const;

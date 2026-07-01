import { IStore } from "./storeInterface";

interface WindowEntry {
  count: number;
  resetTime: number;
}
interface BucketEntry {
  tokens: number;
  lastRefill: number;
}

export class MemoryStore implements IStore {
  private windows = new Map<string, WindowEntry>();
  private buckets = new Map<string, BucketEntry>();

  private locks = new Map<string, Promise<void>>();

  private async withLock<T>(key: string, fn: () => T | Promise<T>): Promise<T> {
    while (this.locks.has(key)) {
      await this.locks.get(key);
    }
    let resolve: () => void;
    const promise = new Promise<void>((r) => {
      resolve = r;
    });
    this.locks.set(key, promise);
    try {
      return await fn();
    } finally {
      this.locks.delete(key);
      resolve!();
    }
  }

  async incrementAndGetFixedWindow(
    key: string,
    windowMs: number,
    now: number,
  ): Promise<{ count: number; resetTime: number }> {
    let entry = this.windows.get(key);
    if (!entry || now >= entry.resetTime) {
      entry = { count: 0, resetTime: now + windowMs };
    }
    entry.count += 1;
    this.windows.set(key, entry);
    return { count: entry.count, resetTime: entry.resetTime };
  }

  async consumeToken(
    key: string,
    capacity: number,
    refillRate: number,
    now: number,
  ): Promise<{ allowed: boolean; tokensLeft: number; nextRefillTime: number }> {
    let b = this.buckets.get(key);
    if (!b) {
      b = { tokens: capacity, lastRefill: now };
    }

    const elapsedSec = (now - b.lastRefill) / 1000;
    const newTokens = Math.min(capacity, b.tokens + elapsedSec * refillRate);
    b.tokens = newTokens;
    b.lastRefill = now;

    let allowed = false;
    let tokensLeft = b.tokens;

    if (b.tokens >= 1) {
      b.tokens -= 1;
      tokensLeft = b.tokens;
      allowed = true;
    }

    this.buckets.set(key, b);

    const nextRefillTime = allowed
      ? 0
      : now + Math.ceil(((1 - b.tokens) / refillRate) * 1000);

    return { allowed, tokensLeft, nextRefillTime };
  }
}

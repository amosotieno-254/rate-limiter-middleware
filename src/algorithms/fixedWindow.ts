import { IStore } from "../stores/storeInterface";

export interface FixedWindowResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export async function applyFixedWindow(
  store: IStore,
  key: string,
  windowMs: number,
  maxRequests: number,
): Promise<FixedWindowResult> {
  const now = Date.now();
  const { count, resetTime } = await store.incrementAndGetFixedWindow(
    key,
    windowMs,
    now,
  );

  const used = count;
  const remaining = Math.max(0, maxRequests - used);
  const allowed = used <= maxRequests;
  const retryAfterSec = Math.ceil((resetTime - now) / 1000);

  return { allowed, remaining, retryAfterSec };
}

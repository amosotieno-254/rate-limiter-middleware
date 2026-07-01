import { IStore } from "../stores/storeInterface";

export interface TokenBucketResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export async function applyTokenBucket(
  store: IStore,
  key: string,
  capacity: number,
  refillRate: number, // tokens per second
): Promise<TokenBucketResult> {
  const now = Date.now();
  const bucketKey = `tb:${key}`;
  const { allowed, tokensLeft, nextRefillTime } = await store.consumeToken(
    bucketKey,
    capacity,
    refillRate,
    now,
  );

  const retryAfterSec = allowed ? 0 : Math.ceil((nextRefillTime - now) / 1000);

  return {
    allowed,
    remaining: Math.floor(tokensLeft),
    retryAfterSec,
  };
}

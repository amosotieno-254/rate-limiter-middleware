import { RedisStore } from "../stores/redisStore";
import { applyFixedWindow } from "../algorithms/fixedWindow";
import { applyTokenBucket } from "../algorithms/tokenBucket";
import Redis from "ioredis";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
let store: RedisStore | null = null;

beforeAll(async () => {
  const r = new Redis(redisUrl, { lazyConnect: true });
  try {
    await r.connect();
    await r.ping();
    store = new RedisStore(redisUrl);
    r.disconnect();
  } catch {}
});

const describeIfRedis = () => (store ? describe : describe.skip);

describeIfRedis()("Redis Store", () => {
  it("1 – fixed window increments and rejects", async () => {
    const key = "fw-" + Date.now();
    for (let i = 0; i < 3; i++)
      expect((await applyFixedWindow(store!, key, 5000, 3)).allowed).toBe(true);
    expect((await applyFixedWindow(store!, key, 5000, 3)).allowed).toBe(false);
  });
  it("2 – fixed window resets after window", async () => {
    const key = "fw-reset-" + Date.now();
    await applyFixedWindow(store!, key, 100, 1);
    await new Promise((r) => setTimeout(r, 150));
    const r = await applyFixedWindow(store!, key, 100, 1);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(0);
  });
  it("3 – token bucket burst and refill", async () => {
    const key = "tb-" + Date.now();
    for (let i = 0; i < 4; i++) await applyTokenBucket(store!, key, 4, 2);
    expect((await applyTokenBucket(store!, key, 4, 2)).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 600));
    expect((await applyTokenBucket(store!, key, 4, 2)).allowed).toBe(true);
  });
  it("4 – separate callers", async () => {
    const a = "sep-a-" + Date.now(),
      b = "sep-b-" + Date.now();
    await applyFixedWindow(store!, a, 5000, 1);
    expect((await applyFixedWindow(store!, a, 5000, 1)).allowed).toBe(false);
    expect((await applyFixedWindow(store!, b, 5000, 1)).allowed).toBe(true);
  });
  it("5 – fixed window 429 gives Retry-After", async () => {
    const key = "retry-" + Date.now();
    await applyFixedWindow(store!, key, 5000, 1);
    const r = await applyFixedWindow(store!, key, 5000, 1);
    expect(r.retryAfterSec).toBeGreaterThan(0);
    expect(r.retryAfterSec).toBeLessThanOrEqual(5);
  });
});

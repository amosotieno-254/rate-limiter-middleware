import { MemoryStore } from "../stores/memoryStore";
import { applyTokenBucket } from "../algorithms/tokenBucket";

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});

describe("Token Bucket", () => {
  const cap = 5,
    rate = 2;

  it("1 – burst up to capacity", async () => {
    for (let i = 0; i < cap; i++) {
      const r = await applyTokenBucket(store, "b1", cap, rate);
      expect(r.allowed).toBe(true);
      expect(r.remaining).toBe(cap - 1 - i);
    }
    const r = await applyTokenBucket(store, "b1", cap, rate);
    expect(r.allowed).toBe(false);
  });
  it("2 – refills after waiting", async () => {
    for (let i = 0; i < cap; i++)
      await applyTokenBucket(store, "b2", cap, rate);
    await new Promise((r) => setTimeout(r, 600));
    const r = await applyTokenBucket(store, "b2", cap, rate);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(0);
  });
  it("3 – never exceeds capacity after idle", async () => {
    await new Promise((r) => setTimeout(r, 200));
    const r = await applyTokenBucket(store, "b3", cap, 1);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(cap - 1);
  });
  it("4 – different callers have separate buckets", async () => {
    await applyTokenBucket(store, "x", cap, rate);
    await applyTokenBucket(store, "x", cap, rate);
    const r = await applyTokenBucket(store, "y", cap, rate);
    expect(r.allowed).toBe(true);
  });
  it("5 – Retry-After when empty", async () => {
    // drain all tokens (capacity is 5)
    for (let i = 0; i < cap; i++) {
      await applyTokenBucket(store, "b5", cap, 0.5);
    }
    const r = await applyTokenBucket(store, "b5", cap, 0.5);
    expect(r.allowed).toBe(false);
    expect(r.retryAfterSec).toBeGreaterThan(0);
    expect(r.retryAfterSec).toBeLessThanOrEqual(3);
  });
});

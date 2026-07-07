import { MemoryStore } from "../stores/memoryStore";
import { applyFixedWindow } from "../algorithms/fixedWindow";

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});

describe("Fixed Window", () => {
  it("1 – allows requests up to the limit", async () => {
    for (let i = 0; i < 3; i++) {
      const r = await applyFixedWindow(store, "u1", 10000, 3);
      expect(r.allowed).toBe(true);
      expect(r.remaining).toBe(2 - i);
    }
  });
  it("2 – rejects when limit exceeded", async () => {
    for (let i = 0; i < 3; i++) await applyFixedWindow(store, "u2", 10000, 3);
    const r = await applyFixedWindow(store, "u2", 10000, 3);
    expect(r.allowed).toBe(false);
    expect(r.remaining).toBe(0);
  });
  it("3 – resets count after window ends", async () => {
    await applyFixedWindow(store, "u3", 100, 2);
    await new Promise((r) => setTimeout(r, 150));
    const r = await applyFixedWindow(store, "u3", 100, 2);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(1);
  });
  it("4 – tracks different callers independently", async () => {
    await applyFixedWindow(store, "a", 60000, 2);
    await applyFixedWindow(store, "a", 60000, 2);
    expect((await applyFixedWindow(store, "a", 60000, 2)).allowed).toBe(false);
    expect((await applyFixedWindow(store, "b", 60000, 2)).allowed).toBe(true);
  });
  it("5 – Retry-After tells seconds until window reset", async () => {
    const w = 2000;
    await applyFixedWindow(store, "u5", w, 1);
    const r = await applyFixedWindow(store, "u5", w, 1);
    expect(r.retryAfterSec).toBeGreaterThan(0);
    expect(r.retryAfterSec).toBeLessThanOrEqual(w / 1000 + 1);
  });
});

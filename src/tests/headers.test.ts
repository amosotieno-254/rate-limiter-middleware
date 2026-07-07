import express from "express";
import http from "http";
import { createRateLimiter } from "../middleware/rateLimiter";

let server: http.Server;
const port = 3100;
beforeAll((done) => {
  const app = express();
  app.get(
    "/fixed",
    createRateLimiter({
      algorithm: "fixedWindow",
      windowMs: 10000,
      maxRequests: 2,
      callerKey: "ip",
    }),
    (req, res) => res.json({ ok: true }),
  );
  server = app.listen(port, done);
});
afterAll(() => server.close());
const url = `http://localhost:${port}/fixed`;

describe("Headers", () => {
  it("1 – allowed response has X-RateLimit-Remaining", async () => {
    const r = await fetch(url);
    expect(r.status).toBe(200);
    expect(r.headers.get("x-ratelimit-remaining")).toBeDefined();
  });
  it("2 – allowed response has NO Retry-After", async () => {
    const r = await fetch(url);
    expect(r.headers.get("retry-after")).toBeNull();
  });
  it("3 – rejected response is 429", async () => {
    await fetch(url);
    await fetch(url);
    const r = await fetch(url);
    expect(r.status).toBe(429);
  });
  it("4 – 429 includes Retry-After", async () => {
    await fetch(url);
    await fetch(url);
    const r = await fetch(url);
    expect(r.headers.get("retry-after")).toBeDefined();
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
  });
  it("5 – 429 X-RateLimit-Remaining is 0", async () => {
    await fetch(url);
    await fetch(url);
    const r = await fetch(url);
    expect(r.headers.get("x-ratelimit-remaining")).toBe("0");
  });
  it("6 – token bucket 429 also has Retry-After", async () => {
    const tbApp = express();
    tbApp.get(
      "/tb",
      createRateLimiter({
        algorithm: "tokenBucket",
        capacity: 1,
        refillRate: 0.1,
        callerKey: "ip",
      }),
      (req, res) => res.json({ ok: true }),
    );
    const tbServer = tbApp.listen(3101);
    try {
      await fetch("http://localhost:3101/tb");
      const r = await fetch("http://localhost:3101/tb");
      expect(r.status).toBe(429);
      expect(r.headers.get("retry-after")).toBeDefined();
    } finally {
      tbServer.close();
    }
  });
});

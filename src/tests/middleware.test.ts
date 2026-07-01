import express from "express";
import http from "http";
import { createRateLimiter } from "../middleware/rateLimiter";

describe("Middleware Integration", () => {
  it("1 – different algorithms on different routes", async () => {
    const app = express();
    app.get(
      "/fw",
      createRateLimiter({
        algorithm: "fixedWindow",
        windowMs: 10000,
        maxRequests: 2,
        callerKey: "ip",
      }),
      (req, res) => res.send("ok"),
    );
    app.get(
      "/tb",
      createRateLimiter({
        algorithm: "tokenBucket",
        capacity: 3,
        refillRate: 1,
        callerKey: "ip",
      }),
      (req, res) => res.send("ok"),
    );
    const server = app.listen(0);
    const base = `http://localhost:${(server.address() as any).port}`;
    try {
      await fetch(base + "/fw");
      await fetch(base + "/fw");
      expect((await fetch(base + "/fw")).status).toBe(429);
      for (let i = 0; i < 3; i++) await fetch(base + "/tb");
      expect((await fetch(base + "/tb")).status).toBe(429);
    } finally {
      server.close();
    }
  });

  it("2 – no limiter → no restriction", async () => {
    const app = express();
    app.get("/free", (req, res) => res.send("free"));
    const server = app.listen(0);
    const base = `http://localhost:${(server.address() as any).port}`;
    try {
      for (let i = 0; i < 20; i++)
        expect((await fetch(base + "/free")).status).toBe(200);
    } finally {
      server.close();
    }
  });
  it("3 – handler not called when rejected", async () => {
    let called = false;
    const app = express();
    app.get(
      "/limit",
      createRateLimiter({
        algorithm: "fixedWindow",
        windowMs: 10000,
        maxRequests: 1,
        callerKey: "header:X-Test-Id", // unique per test run
      }),
      (req, res) => {
        called = true;
        res.send("ok");
      },
    );
    const server = app.listen(0);
    const base = `http://localhost:${(server.address() as any).port}`;
    const headers = { "X-Test-Id": "test3-" + Date.now() };
    try {
      await fetch(base + "/limit", { headers });
      expect(called).toBe(true);
      called = false;
      await fetch(base + "/limit", { headers });
      expect(called).toBe(false);
    } finally {
      server.close();
    }
  });
  it("4 – different callers have separate limits", async () => {
    const app = express();
    app.get(
      "/test",
      createRateLimiter({
        algorithm: "fixedWindow",
        windowMs: 10000,
        maxRequests: 1,
        callerKey: "header:X-Caller", // custom caller ID
      }),
      (req, res) => res.send("ok"),
    );
    const server = app.listen(0);
    const base = `http://localhost:${(server.address() as any).port}`;
    try {
      expect(
        (await fetch(base + "/test", { headers: { "X-Caller": "A" } })).status,
      ).toBe(200);
      expect(
        (await fetch(base + "/test", { headers: { "X-Caller": "A" } })).status,
      ).toBe(429);
      expect(
        (await fetch(base + "/test", { headers: { "X-Caller": "B" } })).status,
      ).toBe(200);
    } finally {
      server.close();
    }
  });

  it("5 – custom caller key (header)", async () => {
    const app = express();
    app.get(
      "/c",
      createRateLimiter({
        algorithm: "fixedWindow",
        windowMs: 10000,
        maxRequests: 1,
        callerKey: "header:X-Key",
      }),
      (req, res) => res.send("ok"),
    );
    const server = app.listen(0);
    const base = `http://localhost:${(server.address() as any).port}`;
    try {
      expect(
        (await fetch(base + "/c", { headers: { "X-Key": "k1" } })).status,
      ).toBe(200);
      expect(
        (await fetch(base + "/c", { headers: { "X-Key": "k1" } })).status,
      ).toBe(429);
      expect(
        (await fetch(base + "/c", { headers: { "X-Key": "k2" } })).status,
      ).toBe(200);
    } finally {
      server.close();
    }
  });
});

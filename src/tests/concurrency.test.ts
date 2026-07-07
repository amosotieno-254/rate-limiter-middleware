import express from "express";
import http from "http";
import { createRateLimiter } from "../middleware/rateLimiter";

process.env.STORE = "memory";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function makeRequests(
  url: string,
  total: number,
  concurrency: number,
): Promise<number[]> {
  const results: number[] = [];
  let index = 0;
  const workers = Array(concurrency)
    .fill(0)
    .map(async () => {
      while (index < total) {
        const current = index++;
        if (current >= total) break;
        try {
          const res = await fetch(url + "?req=" + current);
          results.push(res.status);
        } catch {
          results.push(500);
        }
      }
    });
  await Promise.all(workers);
  return results;
}

describe("Concurrency simulation", () => {
  let server: http.Server;
  let app: express.Express;
  const port = 3001;

  beforeAll((done) => {
    app = express();
    app.get(
      "/fixed",
      createRateLimiter({
        algorithm: "fixedWindow",
        windowMs: 5000,
        maxRequests: 5,
        callerKey: "ip",
      }),
      (req, res) => res.json({ ok: true }),
    );
    server = app.listen(port, done);
  });

  afterAll(() => server.close());

  it("fixed window never exceeds limit under concurrent load", async () => {
    const statuses = await makeRequests(
      `http://localhost:${port}/fixed`,
      30,
      15,
    );
    const allowed = statuses.filter((s) => s === 200).length;
    expect(allowed).toBeLessThanOrEqual(5);
    expect(statuses).toContain(429);
  });

  it("token bucket never exceeds capacity under concurrent load", async () => {
    const tbApp = express();
    tbApp.get(
      "/tb",
      createRateLimiter({
        algorithm: "tokenBucket",
        capacity: 3,
        refillRate: 10,
        callerKey: "ip",
      }),
      (req, res) => res.json({ ok: true }),
    );
    const tbServer = tbApp.listen(3002);
    try {
      const statuses = await makeRequests("http://localhost:3002/tb", 10, 10);
      const allowed = statuses.filter((s) => s === 200).length;
      expect(allowed).toBeLessThanOrEqual(3);
      expect(statuses).toContain(429);
    } finally {
      tbServer.close();
    }
  });
});

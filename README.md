# Rate Limiter Middleware

## What This Middleware Does

This is middleware for Express. It limits how many requests a single caller (by IP address, API key, or user ID) can make to a route in a certain time.

It supports two methods:

- **Fixed Window** – counts requests in a time window and resets at the end.
- **Token Bucket** – a bucket that fills slowly; you can burst if you have tokens.

When a caller goes over the limit, the server responds with **429 Too Many Requests** and headers that tell the caller when to try again.

For production (multiple server copies), it uses **Redis** so all copies share the same counters. You can also add trusted callers to an **allowlist** that changes at runtime without restarting the server.

---

## Installation

```bash
git clone https://github.com/amosotieno-254/rate-limiter-middleware.git
cd rate-limiter-middleware
npm install
```

## Running Tests

```bash
# Run all tests (Redis tests are skipped if Redis is not running)
npm test

# Run only the concurrency test
npm test -- --testPathPattern concurrency

# Run Redis tests (start Redis first):
docker run -d -p 6379:6379 redis:alpine
REDIS_URL=redis://localhost:6379 npm test -- --testPathPattern redisStore
```

Tests cover:

- Fixed window and token bucket behavior
- HTTP headers (429, Retry-After, remaining)
- Per-route configuration
- Concurrency safety (many requests at once)
- Redis storage

## Protecting a Route

Wrap your route handler with `createRateLimiter`.

```ts
import express from 'express';
import { createRateLimiter } from './middleware/rateLimiter';

const app = express();

app.get(
  '/api/data',
  createRateLimiter({
    algorithm: 'fixedWindow',
    windowMs: 60_000,   // 1 minute
    maxRequests: 10,    // 10 requests per minute per IP
    callerKey: 'ip',    // identify caller by IP address
  }),
  (req, res) => {
    res.json({ data: 'your data' });
  }
);

app.listen(3000);
```

If the caller exceeds the limit, they get a 429 response before reaching your handler.

## Configuring Limits Per Route

Each route gets its own config object:

| Option | Meaning |
|---|---|
| `algorithm` | `'fixedWindow'` or `'tokenBucket'` |
| `callerKey` | How to identify the caller: `'ip'` (default), `'header:X-API-Key'`, `'user.id'` |
| `windowMs` | Window length in ms (fixed window only) |
| `maxRequests` | Requests allowed per window (fixed window only) |
| `capacity` | Max tokens the bucket can hold (token bucket only) |
| `refillRate` | Tokens added per second (token bucket only) |

Example with token bucket and a custom API key header:

```ts
app.post('/api/upload', createRateLimiter({
  algorithm: 'tokenBucket',
  capacity: 5,
  refillRate: 2,            // 2 tokens per second
  callerKey: 'header:X-API-Key',
}), uploadHandler);
```

Routes without the middleware have no limits.

## Choosing an Algorithm (Token Bucket vs Fixed Window)

### Fixed Window

- Counts requests in a fixed time window (e.g., 60 seconds).
- When the window ends, the counter resets to zero.
- Boundary burst problem: a caller can send a burst at the very end of one window and another burst at the start of the next, getting double the rate for a moment.

### Token Bucket

- A bucket has a capacity and refills at a steady rate.
- Each request takes one token. If the bucket is empty, the request is rejected.
- While idle, tokens build up (up to the capacity), allowing a burst later.
- Over time, the average rate cannot exceed the refill rate.
- No boundary burst problem.

**Recommendation:** Use token bucket when you want to allow short bursts but keep a steady average rate.

## The Response Headers

When a request is allowed:

- `X-RateLimit-Remaining`: how many requests or tokens are still left.

When a request is blocked (429):

- `Retry-After`: seconds to wait before trying again.
  - Fixed window: seconds until the window resets.
  - Token bucket: seconds until at least one token is available.
- `X-RateLimit-Remaining`: usually 0.

## In-Memory vs Redis (and the Distributed-State Limitation)

By default, counters are kept in server memory. This works for a single server copy.

In production, you usually run several copies behind a load balancer. Each copy would keep its own counters, so a caller's requests get split among them. The real limit becomes about (limit × number of copies). Counters are also lost on restart.

**Solution:** Use Redis. Set `STORE=redis` and `REDIS_URL`. Then all server copies share the same counters, making the limit correct across all instances.

## Using Redis

Start Redis:

```bash
docker compose up -d
```

Start the server:

```bash
STORE=redis REDIS_URL=redis://localhost:6379 npm run dev
```

No code changes needed.

## Running the Concurrency Tests

These tests check that the limiter never allows more requests than the limit, even when many requests arrive at the same time.

```bash
npm test -- --testPathPattern concurrency
```

It starts a test server, sends parallel requests, and counts how many are allowed. The in-memory store uses a lock; the Redis store uses atomic Lua scripts.

## The Allowlist

You can add trusted callers (like internal services) to an allowlist. They never get rate limited.

### Changing the Allowlist at Runtime (No Restart)

In code:

```ts
import { allowlist } from './allowlist/allowlist';
allowlist.add('192.168.1.1');
allowlist.remove('192.168.1.1');
```

Or via admin endpoints:

```bash
curl -X POST http://localhost:3000/admin/allowlist/add \
  -H "Content-Type: application/json" \
  -d '{"identifier":"192.168.1.1"}'

curl -X POST http://localhost:3000/admin/allowlist/remove \
  -H "Content-Type: application/json" \
  -d '{"identifier":"192.168.1.1"}'
```

Changes take effect immediately.

## Known Limitations

- In-memory store is for one server instance only. For multiple instances, use Redis.
- Redis atomicity uses Lua scripts. They work on a single Redis node but may not work in a Redis Cluster without extra care.
- Allowlist is stored in memory and is lost on restart. You need a database to keep it permanent.
- Headers could be overwritten if your handler sends a response before the middleware finishes. Let the middleware complete first.
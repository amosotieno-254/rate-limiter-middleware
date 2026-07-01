## In-Memory vs Redis (and the Distributed-State Limitation)

When the rate limiter uses **in‑memory storage**, each running instance of your
service keeps its own counters. This is fine for a single process, but in
production you typically run several instances behind a load balancer. Because
every instance counts only the requests it sees, a caller’s effective limit is
multiplied by the number of instances. For example, a 10 requests/minute limit
with 3 instances can allow up to ~30 requests/minute. In‑memory state is also
lost on restart or deploy.

For correct limits across multiple instances you must use a **shared store**.
This project provides a **Redis‑backed store** for that purpose.

### Using Redis

Set the environment variable `STORE=redis` (and optionally `REDIS_URL`).
The default Redis URL is `redis://localhost:6379`.

```bash
STORE=redis REDIS_URL=redis://localhost:6379 npm run dev
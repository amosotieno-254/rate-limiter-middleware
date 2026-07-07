import express from "express";
import { createRateLimiter } from "./middleware/rateLimiter";

const app = express();
const port = 3000;

app.get(
  "/fixed",
  createRateLimiter({
    algorithm: "fixedWindow",
    windowMs: 10000,
    maxRequests: 3,
    callerKey: "ip",
  }),
  (req, res) => res.json({ message: "Fixed window OK" }),
);
app.get(
  "/bucket",
  createRateLimiter({
    algorithm: "tokenBucket",
    capacity: 5,
    refillRate: 1,
    callerKey: "ip",
  }),
  (req, res) => res.json({ message: "Token bucket OK" }),
);

app.get("/free", (req, res) => res.json({ message: "No rate limiting here" }));

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
  console.log("Routes: /fixed (fixed window), /bucket (token bucket), /free");
});

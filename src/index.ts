import express from "express";
import { createRateLimiter } from "./middleware/rateLimiter";

const app = express();
const port = 3000;

app.get(
  "/limited",
  createRateLimiter({
    algorithm: "fixedWindow",
    windowMs: 10_000, // 10 seconds
    maxRequests: 3,
    callerKey: "ip",
  }),
  (req, res) => res.json({ message: "You are within the limit!" }),
);

app.get("/free", (req, res) => res.json({ message: "No rate limiting here" }));

app.listen(port, () => {
  console.log(`Phase 1 running → http://localhost:${port}`);
});

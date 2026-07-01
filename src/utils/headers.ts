import { Response } from "express";

export function setRateLimitHeaders(
  res: Response,
  remaining: number,
  retryAfterSec?: number,
) {
  res.setHeader("X-RateLimit-Remaining", remaining.toString());
  if (retryAfterSec !== undefined) {
    res.setHeader("Retry-After", retryAfterSec.toString());
  }
}

export function sendRateLimited(
  res: Response,
  remaining: number,
  retryAfterSec: number,
) {
  setRateLimitHeaders(res, remaining, retryAfterSec);
  res.status(429).json({ message: "Too Many Requests" });
}

import { Request, Response, NextFunction } from "express";
import { getCallerKey } from "../utils/callerIdentifier";
import { applyFixedWindow } from "../algorithms/fixedWindow";
import { MemoryStore } from "../stores/memoryStore";
import { setRateLimitHeaders, sendRateLimited } from "../utils/headers";
import type { FixedWindowConfig } from "../config/limiterConfig";

const store = new MemoryStore();

export function createRateLimiter(config: FixedWindowConfig) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const callerId = getCallerKey(req, config.callerKey || "ip");
    const result = await applyFixedWindow(
      store,
      callerId,
      config.windowMs,
      config.maxRequests,
    );

    if (result.allowed) {
      setRateLimitHeaders(res, result.remaining);
      next();
    } else {
      sendRateLimited(res, result.remaining, result.retryAfterSec);
    }
  };
}

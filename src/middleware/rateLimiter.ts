import { Request, Response, NextFunction } from "express";
import { getCallerKey } from "../utils/callerIdentifier";
import { applyFixedWindow } from "../algorithms/fixedWindow";
import { applyTokenBucket } from "../algorithms/tokenBucket";
import { createStore } from "../stores/storeInterface";
import { setRateLimitHeaders, sendRateLimited } from "../utils/headers";
import type { RouteConfig } from "../config/limiterConfig";

export function createRateLimiter(config: RouteConfig) {
  const store = createStore();

  return async (req: Request, res: Response, next: NextFunction) => {
    const callerId = getCallerKey(req, config.callerKey || "ip");

    let result;
    if (config.algorithm === "fixedWindow") {
      result = await applyFixedWindow(
        store,
        callerId,
        config.windowMs,
        config.maxRequests,
      );
    } else if (config.algorithm === "tokenBucket") {
      result = await applyTokenBucket(
        store,
        callerId,
        config.capacity,
        config.refillRate,
      );
    } else {
      return next();
    }

    if (result.allowed) {
      setRateLimitHeaders(res, result.remaining);
      next();
    } else {
      sendRateLimited(res, result.remaining, result.retryAfterSec);
    }
  };
}

import { Request, Response, NextFunction } from "express";
import { getCallerKey } from "../utils/callerIdentifier";
import { applyFixedWindow } from "../algorithms/fixedWindow";
import { MemoryStore } from "../stores/memoryStore";
import type { FixedWindowConfig } from "../config/limiterConfig";

// In Phase 1 we only have in-memory store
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
      next();
    } else {
      res.status(429).json({ message: "Too Many Requests" });
    }
  };
}

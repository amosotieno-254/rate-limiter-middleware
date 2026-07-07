export type Algorithm = "fixedWindow" | "tokenBucket";
export type CallerKeyType = "ip" | `header:${string}` | "user.id";

export interface BaseConfig {
  algorithm: Algorithm;
  callerKey?: CallerKeyType;
}

export interface FixedWindowConfig extends BaseConfig {
  algorithm: "fixedWindow";
  windowMs: number;
  maxRequests: number;
  callerKey?: CallerKeyType;
}

export interface TokenBucketConfig extends BaseConfig {
  algorithm: "tokenBucket";
  capacity: number;
  refillRate: number;
}
export type RouteConfig = FixedWindowConfig | TokenBucketConfig;

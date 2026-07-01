export type CallerKeyType = "ip" | `header:${string}` | "user.id";

export interface FixedWindowConfig {
  algorithm: "fixedWindow";
  windowMs: number;
  maxRequests: number;
  callerKey?: CallerKeyType; // defaults to 'ip'
}

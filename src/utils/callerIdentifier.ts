import { Request } from "express";
import { CallerKeyType } from "../config/limiterConfig";

export function getCallerKey(
  req: Request,
  keyType: CallerKeyType = "ip",
): string {
  if (keyType === "ip") {
    return req.ip || req.socket.remoteAddress || "unknown";
  }
  if (keyType.startsWith("header:")) {
    const headerName = keyType.slice(7);
    return (req.headers[headerName.toLowerCase()] as string) || "unknown";
  }
  if (keyType === "user.id") {
    return (req as any).user?.id || "unknown";
  }
  return "unknown";
}

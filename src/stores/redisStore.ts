import Redis from "ioredis";
import { IStore } from "./storeInterface";

export class RedisStore implements IStore {
  private redis: Redis;

  constructor(redisUrl: string = "redis://localhost:6379") {
    this.redis = new Redis(redisUrl);
  }

  async incrementAndGetFixedWindow(
    key: string,
    windowMs: number,
    now: number,
  ): Promise<{ count: number; resetTime: number }> {
    const script = `
      local key = KEYS[1]
      local windowMs = tonumber(ARGV[1])
      local now = tonumber(ARGV[2])
      local count = redis.call('INCR', key)
      if count == 1 then
        redis.call('PEXPIRE', key, windowMs)
      end
      local ttl = redis.call('PTTL', key)
      if ttl < 0 then ttl = 0 end
      return {count, now + ttl}
    `;
    const result = (await this.redis.eval(
      script,
      1,
      key,
      windowMs.toString(),
      now.toString(),
    )) as [number, number];
    return { count: result[0], resetTime: result[1] };
  }

  async consumeToken(
    key: string,
    capacity: number,
    refillRate: number,
    now: number,
  ): Promise<{ allowed: boolean; tokensLeft: number; nextRefillTime: number }> {
    const script = `
      local key = KEYS[1]
      local capacity = tonumber(ARGV[1])
      local refillRate = tonumber(ARGV[2])
      local now = tonumber(ARGV[3])
      local bucket = redis.call('HMGET', key, 'tokens', 'lastRefill')
      local tokens = tonumber(bucket[1]) or capacity
      local lastRefill = tonumber(bucket[2]) or now

      local elapsedSec = (now - lastRefill) / 1000.0
      tokens = math.min(capacity, tokens + elapsedSec * refillRate)
      local allowed = 0
      if tokens >= 1 then
        tokens = tokens - 1
        allowed = 1
      end
      redis.call('HMSET', key, 'tokens', tokens, 'lastRefill', now)
      redis.call('PEXPIRE', key, 60000)
      local nextRefillTime
      if allowed == 1 then
        nextRefillTime = 0
      else
        local timeForOneToken = 1.0 / refillRate * 1000
        nextRefillTime = now + timeForOneToken - (tokens * 1000 / refillRate)
      end
      return {allowed, tokens, nextRefillTime}
    `;
    const result = (await this.redis.eval(
      script,
      1,
      key,
      capacity.toString(),
      refillRate.toString(),
      now.toString(),
    )) as [number, number, number];
    return {
      allowed: result[0] === 1,
      tokensLeft: result[1],
      nextRefillTime: result[2],
    };
  }
}

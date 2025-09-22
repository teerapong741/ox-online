import type { RedisClientType } from 'redis';

export async function allowFixedWindow(
  redis: RedisClientType,
  key: string,
  limit: number,
  windowSec: number,
): Promise<boolean> {
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, windowSec);
  return n <= limit;
}

export async function rateLimitOrThrow(
  redis: RedisClientType,
  key: string,
  limit: number,
  windowSec: number,
  message = 'rate limited',
) {
  const ok = await allowFixedWindow(redis, key, limit, windowSec);
  if (!ok) {
    const err: any = new Error(message);
    err.code = 'RATE_LIMITED';
    throw err;
  }
}
import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

export const redis = new Redis(env.redisUrl, {
  maxRetriesPerRequest: 2,
  lazyConnect: true,
});

redis.on('error', (err) => {
  logger.warn('Redis connection warning', { error: err.message });
});

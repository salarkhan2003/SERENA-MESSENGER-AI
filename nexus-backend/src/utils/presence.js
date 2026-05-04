const { getRedis } = require('../config/redis');

const ONLINE_TTL = 35; // seconds

const setUserOnline = async (userId) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.set(`user:${userId}:online`, '1', { EX: ONLINE_TTL });
};

const setUserOffline = async (userId) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.del(`user:${userId}:online`);
};

const isUserOnline = async (userId) => {
  const redis = getRedis();
  if (!redis) return false;
  const val = await redis.get(`user:${userId}:online`);
  return val === '1';
};

const refreshPresence = async (userId) => {
  const redis = getRedis();
  if (!redis) return;
  await redis.expire(`user:${userId}:online`, ONLINE_TTL);
};

module.exports = { setUserOnline, setUserOffline, isUserOnline, refreshPresence };

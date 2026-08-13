import IORedis from "ioredis";
import { config } from "../config";

// BullMQ requires maxRetriesPerRequest: null on the connection it manages.
export const connection = new IORedis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  maxRetriesPerRequest: null,
});

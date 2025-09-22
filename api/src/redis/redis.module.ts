import { Global, Module } from "@nestjs/common";
import { createClient } from "redis";
import { RedisClient } from "src/types/redis-client.type";

@Global()
@Module({
  providers: [
    {
      provide: 'REDIS',
      useFactory: async (): Promise<RedisClient> => {
        const client = createClient({ url: process.env.REDIS_URL });
        client.on('error', (e) => console.error('Redis error', e));
        await client.connect();
        return client;
      },
    },
  ],
  exports: ['REDIS'],
})
export class RedisModule {}
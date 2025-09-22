import { IoAdapter } from '@nestjs/platform-socket.io';
import { INestApplication } from '@nestjs/common';
import { createClient } from 'redis';
import { createAdapter } from '@socket.io/redis-adapter';
import type { ServerOptions } from 'socket.io';

export class RedisIoAdapter extends IoAdapter {
  private pubClient;
  private subClient;

  constructor(private app: INestApplication) { super(app); }

  async connectToRedis() {
    const url = process.env.REDIS_URL!;
    this.pubClient = createClient({ url });
    this.subClient = this.pubClient.duplicate();

    this.pubClient.on('error', (e) => console.error('Redis pub error', e));
    this.subClient.on('error', (e) => console.error('Redis sub error', e));

    await this.pubClient.connect();
    await this.subClient.connect();
  }

  createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, {
      ...options,
      cors: {
        origin: process.env.WEB_BASE_URL || 'http://localhost:3000',
        credentials: true,
      },
    });
    server.adapter(createAdapter(this.pubClient, this.subClient));
    return server;
  }
}
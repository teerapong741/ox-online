import { Global, Module } from '@nestjs/common';
import { Pool } from 'pg';
import { DbService } from './db.service';

export const DB_POOL = 'DB_POOL';

@Global()
@Module({
  providers: [
    {
      provide: DB_POOL,
      useFactory: async () => {
        const pool = new Pool({ connectionString: process.env.DATABASE_URL });
        await pool.query('SELECT 1');
        return pool;
      },
    },
    DbService,
  ],
  exports: [DB_POOL, DbService],
})
export class DatabaseModule {}
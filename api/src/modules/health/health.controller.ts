import { Controller, Get } from '@nestjs/common';
import { DbService } from 'src/database/db.service';

@Controller('health')
export class HealthController {
  constructor(private db: DbService) {}

  @Get()
  async ping() {
    const r = await this.db.query<{ now: string }>('SELECT now() as now');
    return { status: 'ok', time: r.rows[0].now };
  }
}
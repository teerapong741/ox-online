import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminGuard } from '../auth/admin.guard';
import { AuthService } from '../auth/auth.service';

@Module({
  controllers: [AdminController],
  providers: [AuthService, AdminGuard],
})
export class AdminModule {}
import { Module } from '@nestjs/common';
import { GameService } from './game.service';
import { GameController } from './game.controller';
import { AuthService } from '../auth/auth.service';
import { BotService } from '../bot/bot.service';
import { ScoringService } from '../score/scoring.service';

@Module({
  providers: [GameService, AuthService, BotService, ScoringService],
  controllers: [GameController],
})
export class GameModule {}
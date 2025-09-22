import { Module } from '@nestjs/common';
import { DuelGateway } from './duel.gateway';
import { BotService } from 'src/modules/bot/bot.service';
import { GameService } from 'src/modules/game/game.service';
import { AuthService } from 'src/modules/auth/auth.service';
import { ScoringService } from '../score/scoring.service';

@Module({
  providers: [DuelGateway, AuthService, GameService, BotService, ScoringService],
})
export class DuelModule {}
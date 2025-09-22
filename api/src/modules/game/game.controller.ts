import { Body, Controller, Get, Param, ParseIntPipe, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { GameService } from './game.service';
import { AuthService } from '../auth/auth.service';
import { requireUserId } from '../auth/auth.util';
import type { Side } from 'src/types/board.type';
import type { Difficulty } from 'src/types/difficulty.type';

@Controller('matches')
export class GameController {
  constructor(
    private readonly game: GameService,
    private readonly auth: AuthService,
  ) {}

  @Post()
  async create(@Req() req: Request) {
    const userId = await requireUserId(req, this.auth);
    return this.game.createMatchDuel(userId);
  }

  @Post('bot')
  async createBot(
    @Req() req: Request,
    @Body('difficulty') difficulty?: Difficulty,
    @Body('humanSide') humanSide?: Side,
  ) {
    const userId = await requireUserId(req, this.auth);
    return this.game.createMatchBot(userId, difficulty ?? 'easy', humanSide ?? 'X');
  }

  @Post(':id/join')
  async join(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Body('side') side?: Side,
  ) {
    const userId = await requireUserId(req, this.auth);
    return this.game.joinMatch(id, userId, side);
  }

  @Get(':id')
  async get(@Param('id', ParseIntPipe) id: number) {
    return this.game.getMatch(id);
  }

  @Post(':id/move')
  async move(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Body('cellIndex') cellIndex: number,
  ) {
    const userId = await requireUserId(req, this.auth);
    if (!Number.isInteger(cellIndex)) throw new Error('cellIndex must be integer 0..8');
    return this.game.makeMove(id, userId, cellIndex);
  }
}
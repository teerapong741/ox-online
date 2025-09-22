import { Injectable } from '@nestjs/common';
import { fromState } from '../game/board.util';
import { Difficulty } from 'src/types/difficulty.type';
import { pickEasy, pickMedium, pickHard } from './bot-move.util';
import type { Side } from 'src/types/board.type';

@Injectable()
export class BotService {
  pickMove(boardState: string, mySide: Side, difficulty: Difficulty): number {
    const board = fromState(boardState);
    if (difficulty === 'easy')   return pickEasy(board);
    if (difficulty === 'medium') return pickMedium(board, mySide);
    return pickHard(board, mySide);
  }
}
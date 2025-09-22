import {
  WebSocketGateway, WebSocketServer, SubscribeMessage, MessageBody, ConnectedSocket,
  OnGatewayConnection, OnGatewayDisconnect
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import * as cookie from 'cookie';
import * as signature from 'cookie-signature';
import { AuthService } from 'src/modules/auth/auth.service';
import { GameService } from 'src/modules/game/game.service';
import type { RedisClientType } from 'redis';
import { rateLimitOrThrow } from 'src/ws/rate-limit.util';

type MovePayload = { matchId: number; cellIndex: number; reqId?: string };
type JoinPayload = { matchId: number };

const MOVE_PER_SEC = Number(process.env.RL_MOVE_PER_SEC ?? 5);
const MOVE_PER_MIN = Number(process.env.RL_MOVE_PER_MIN ?? 60);

@WebSocketGateway({
  namespace: '/duel',
  cors: {
    origin: process.env.WEB_BASE_URL || 'http://localhost:3000',
    credentials: true,
  },
})
@Injectable()
export class DuelGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() io!: Server;

  constructor(
    private readonly game: GameService,
    private readonly auth: AuthService,
    @Inject('REDIS') private readonly redis: RedisClientType,
  ) {}

  private async getUserIdFromSocket(socket: Socket): Promise<number> {
    const cookieHeader = socket.handshake.headers.cookie || '';
    const parsed = cookie.parse(cookieHeader || '');
    const name = process.env.SESSION_COOKIE_NAME!;
    const signed = parsed[name];
    if (!signed) throw new UnauthorizedException('No session cookie');

    let sid = signed;
    if (sid.startsWith('s:')) {
      const raw = sid.slice(2);
      const unSign = signature.unsign(raw, process.env.SESSION_SECRET!);
      if (!unSign) throw new UnauthorizedException('Bad cookie signature');
      sid = unSign;
    }
    const sess = await this.auth.getSession(sid);
    if (!sess?.userId) throw new UnauthorizedException('Invalid session');
    (socket.data as any).userId = sess.userId;
    return sess.userId;
  }

  async handleConnection(socket: Socket) {
    try {
      await this.getUserIdFromSocket(socket);
      socket.emit('duel:hello', { ok: true });
    } catch (e) {
      socket.emit('duel:error', { message: (e as Error).message || 'unauthorized' });
      socket.disconnect();
    }
  }

  handleDisconnect(_socket: Socket) {}

  @SubscribeMessage('duel:join')
  async onJoin(@ConnectedSocket() socket: Socket, @MessageBody() body: JoinPayload) {
    const userId = await this.getUserIdFromSocket(socket);
    const { matchId } = body;

    const { participants } = await this.game.getMatch(matchId);
    const isParticipant = participants.some((p: any) => p.user_id === userId);
    if (!isParticipant) {
      socket.emit('duel:error', { message: 'not a participant' });
      return;
    }

    const room = `match:${matchId}`;
    await socket.join(room);

    const snap = await this.game.getMatch(matchId);
    socket.emit('duel:state', snap);

    socket.to(room).emit('duel:joined', { userId });
  }

  @SubscribeMessage('duel:move')
  async onMove(@ConnectedSocket() socket: Socket, @MessageBody() body: MovePayload) {
    const userId = await this.getUserIdFromSocket(socket);
    const { matchId, cellIndex, reqId } = body;
    const room = `match:${matchId}`;

    try {
      await rateLimitOrThrow(this.redis, `rl:move:sec:${userId}`, MOVE_PER_SEC, 1);
      await rateLimitOrThrow(this.redis, `rl:move:min:${userId}`, MOVE_PER_MIN, 60);

      if (reqId) {
        const key = `idem:move:${matchId}:${userId}:${reqId}`;
        const ok = await this.redis.set(key, '1', { NX: true, EX: 10 });
        if (ok === null) {
          socket.emit('duel:state', await this.game.getMatch(matchId));
          return;
        }
      }
      
      const state = await this.game.makeMove(matchId, userId, cellIndex);
      this.io.to(room).emit('duel:state', await this.game.getMatch(matchId));
      if (state.status === 'finished') this.io.to(room).emit('duel:ended', { matchId });
    } catch (e) {
      const msg = e?.code === 'RATE_LIMITED' ? 'too many moves' : (e?.message || 'move failed');
      socket.emit('duel:error', { message: msg });
    }
  }

  @SubscribeMessage('duel:ping')
  ping(@ConnectedSocket() socket: Socket) {
    socket.emit('duel:pong', { t: Date.now() });
  }
}
import { Injectable, HttpException, HttpStatus, Inject } from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { pkceCodeVerifier, pkceCodeChallenge, randB64Url } from './crypto.util';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { RedisClientType } from 'redis';
import { QueryResult } from 'pg';
import { GoogleIdTokenPayload } from 'src/types/google-id-token-playload.type';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DbService,
    @Inject('REDIS') private readonly redis: RedisClientType,
  ) {}

  async buildLoginRedirectURL(): Promise<string> {
    const state = randB64Url(32);
    const nonce = randB64Url(32);
    const code_verifier = pkceCodeVerifier(64);
    const code_challenge = pkceCodeChallenge(code_verifier);

    await this.redis.set(`oauth:${state}`, JSON.stringify({ code_verifier, nonce, t: Date.now() }), { EX: 600 });

    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: process.env.OAUTH_REDIRECT_URI!,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge,
      code_challenge_method: 'S256',
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: 'consent',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleOAuthCallback({ code, state }: { code: string; state: string; }): Promise<string> {
    const stashStr = await this.redis.get(`oauth:${state}`);
    if (!stashStr) throw new HttpException('Invalid state', HttpStatus.BAD_REQUEST);
    await this.redis.del(`oauth:${state}`);

    const stash: { code_verifier: string; nonce: string } = JSON.parse(stashStr);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        code,
        code_verifier: stash.code_verifier,
        redirect_uri: process.env.OAUTH_REDIRECT_URI!,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) throw new HttpException('Token exchange failed', HttpStatus.BAD_GATEWAY);
    const token = await tokenRes.json() as {
      id_token: string; access_token: string; refresh_token?: string; expires_in: number; token_type: string;
    };

    const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
    const { payload } = await jwtVerify(token.id_token, JWKS, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: process.env.GOOGLE_CLIENT_ID!,
    });
    const idp = payload as GoogleIdTokenPayload;

    if (idp.nonce !== stash.nonce) {
      throw new HttpException('Nonce mismatch', HttpStatus.UNAUTHORIZED);
    }

    const provider = 'google';
    const providerUserId = idp.sub;
    const email = idp.email ?? null;
    const name = idp.name ?? null;
    const avatar = idp.picture ?? null;

    let r: QueryResult<{ user_id: number }> | QueryResult<{ id: number }> = await this.db.query<{ user_id: number }>(
      `SELECT user_id FROM user_identities WHERE provider = $1 AND provider_user_id = $2`,
      [provider, providerUserId],
    );
    let userId: number | null = r.rows[0]?.user_id ?? null;

    if (!userId && email) {
      r = await this.db.query<{ id: number }>(`SELECT id FROM users WHERE email = $1`, [email]);
      userId = r.rows[0]?.id ?? null;
    }

    if (!userId) {
      r = await this.db.query<{ id: number }>(
        `INSERT INTO users (email, display_name, avatar_url)
        VALUES ($1, $2, $3) RETURNING id`,
        [email, name, avatar],
      );
      userId = r.rows[0].id;

      await this.db.query(
        `INSERT INTO user_stats (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
        [userId],
      );
    } else {
      await this.db.query(
        `UPDATE users SET display_name = COALESCE($2, display_name),
                          avatar_url   = COALESCE($3, avatar_url)
        WHERE id = $1`,
        [userId, name, avatar],
      );
    }

    await this.db.query(
      `INSERT INTO user_identities (user_id, provider, provider_user_id)
      VALUES ($1, $2, $3)
      ON CONFLICT (provider, provider_user_id) DO UPDATE SET user_id = EXCLUDED.user_id`,
      [userId, provider, providerUserId],
    );

    const sid = randB64Url(32);
    const ttl = Number(process.env.SESSION_TTL_SECONDS ?? 604800);
    await this.redis.set(
      `sess:${sid}`,
      JSON.stringify({
        userId,
        email,
        name,
        avatar,
        iat: Date.now(),
      }),
      { EX: ttl },
    );

    return sid;
  }

  async deleteSession(sid: string) {
    await this.redis.del(`sess:${sid}`);
  }

  async getSession(sid: string) {
    const s = await this.redis.get(`sess:${sid}`);
    return s ? JSON.parse(s) : null;
  }
}
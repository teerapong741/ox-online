# SPEC — OX Online

## คุณสมบัติหลัก
- ผู้เล่นต้องล็อกอินก่อนเริ่มเกม (OAuth 2.0 / OIDC, BFF cookie)
- โหมด **Bot**: เก็บ **Points** (+1/-1, โบนัสชนะติด 3 ครั้ง)
- โหมด **Duel**: Realtime (Socket.IO + Redis), เก็บ **Elo Rating**
- Leaderboard / Profile / Admin Tools

---

## Data Model (หลัก ๆ)

### ตาราง `users`
- `id` (pk), `email`, `display_name`, `avatar_url`, `elo_rating` (int, default 1000)

### ตาราง `user_stats`
- `user_id` (fk), `games_played`, `wins`, `losses`, `draws`, `best_streak`, `current_streak`,  
  `last_match_at`, `last_elo`,  
  **โหมดบอท**: `points` (int, default 0), `bot_win_streak` (int, default 0)

### ตาราง `matches`
- `id` (pk), `mode` (`'bot'|'duel'`), `status` (`'pending'|'playing'|'finished'`),  
  `board_state` (9 ช่อง), `turn_user_id`, `winner_user_id` (fk|nullable),  
  **`winner_is_bot boolean NOT NULL DEFAULT false`**,  
  `created_at`, `started_at`, `ended_at`

### ตาราง `match_participants`
- `match_id` (fk), `side` (`'X'|'O'`), `user_id` (nullable สำหรับบอท), `is_bot` (boolean)

### ตาราง `rating_history` (เฉพาะ Duel/Elo)
- `user_id`, `match_id`, `rating_before`, `rating_after`, `delta`, `created_at`
- `UNIQUE(user_id, match_id)`

### ตาราง `points_history` (เฉพาะ Bot)
- `user_id`, `match_id`, `delta` (+1 / −1 / +2), `reason` (`bot_win|bot_win_bonus|bot_loss|bot_draw`), `created_at`
- `UNIQUE(user_id, match_id)`

### ตาราง `user_flags` (ตัวอย่าง)
- `user_id`, `ranked_banned` (boolean)

**Indexes แนะนำ**
- `matches(mode, status)`, `match_participants(match_id)`, `match_participants(user_id)`

---

## กติกาคะแนน

### Bot Mode (Points)
- Human ชนะ: `+1` → ถ้าชนะติด 3 ครั้ง **เกมที่สาม** ได้โบนัส `+1` (รวม `+2`) และรีเซ็ตสตรีค
- Human แพ้: `−1`
- เสมอ: `0`
- เก็บลง `user_stats.points`, `user_stats.bot_win_streak`, `points_history`
- เมื่อ **บอทชนะ** ให้บันทึก `matches.winner_is_bot = true` และ `winner_user_id = NULL`

### Duel Mode (Elo)
- มาตรฐาน Elo: `R_new = R_old + K * (S - E)`
- K ใช้จาก env `ELO_K_FACTOR` (เช่น 32)
- บันทึก `rating_history` และอัปเดต `users.elo_rating`, `user_stats.last_elo`
- **ไม่**นับ Elo เมื่อ mode='bot' หรือ `RANKED_COUNT_BOT=false`

---

## REST API (ตัวอย่างสำคัญ)

- `POST /api/auth/login` → redirect ไป OIDC provider  
- `GET  /api/auth/callback` → รับ code แลก token, สร้าง session cookie
- `POST /api/auth/logout` → เคลียร์ session

- `GET  /api/me` → ข้อมูลผู้ใช้ปัจจุบัน (ใช้เช็ก login + role)

- `POST /api/matches` → สร้างแมตช์ (bot หรือ duel)
- `GET  /api/matches/:id` → (snapshot) ข้อมูลแมตช์ + ผู้เล่น + บอร์ด
- `POST /api/matches/:id/move` → (สำหรับ bot) วางหมากในช่อง index

- `GET  /api/leaderboard?mode=duel|bot&order=...&limit=...&offset=...`  
  - Duel: คอลัมน์ Elo/W/L/D/BestStreak  
  - Bot: คอลัมน์ Points/W/L/D

- `GET  /api/users/:id/summary?history=20&pointsHistory=20`  
  - `duel`: { elo_rating, games, wins, losses, draws, best_streak, last_match_at, last_elo, rating_history[] }  
  - `bot`:  { points, bot_win_streak, games, wins, losses, draws, points_history[] }

- Admin:
  - `POST /api/admin/ranked/ban`    `{ userId, reason }`
  - `POST /api/admin/ranked/unban`  `{ userId }`
  - `POST /api/admin/score/adjust`  `{ userId, delta, reason }`
  - `GET  /api/admin/export/leaderboard.csv`

---

## Socket.IO Events (Duel)

Namespace: `/duel` (หรือค่าเริ่มต้น)

- **Client → Server**
  - `duel:create` → สร้างห้อง { side? }
  - `duel:join`   → เข้าห้อง `{ matchId }`
  - `duel:move`   → เดินหมาก `{ matchId, cellIndex, ackId }`  
    - ป้องกันสแปม: rate limit ต่อ socket, de-dup ด้วย `ackId`, DB constraint `UNIQUE(match_id, cell_index)`

- **Server → Client**
  - `duel:joined` → มีคนเข้า/พร้อมเล่น ส่ง snapshot ล่าสุด
  - `duel:state`  → สถานะบอร์ด/เทิร์น/เวลาปัจจุบัน
  - `duel:finish` → ผลลัพธ์ (winner_user_id / winner_is_bot / isDraw)

**Reconnection**
- client reconnect แล้ว emit `duel:join` ใหม่ เพื่อรับ snapshot ล่าสุด

**Redis Adapter**
- เปิดใช้งานด้วย `REDIS_URL` เพื่อกระจายเหตุการณ์ข้าม instance

---

## UI/UX Theme

- Next.js + Tailwind + CSS ตัวแปรสี (ดู `web/src/styles/theme.css`, `globals.css`)
- Glass/Gradient + Dark/Light toggle
- คอมโพเนนต์สำคัญ: `game-card`, `panel`, `ui-field`, `btn-primary`, `btn-ghost`, `badge-*`, `.table-scroll`, `.table-sticky`

---
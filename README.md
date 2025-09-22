# OX Online (Tic-Tac-Toe) — Monorepo

เว็บเกม OX (Tic-Tac-Toe) รองรับ 2 โหมด:
- **Bot Mode**: ผู้เล่น vs บอท พร้อมระบบ **คะแนน Points** (+1/-1 และโบนัสชนะติด 3 ครั้ง)
- **Duel Mode**: ผู้เล่น vs ผู้เล่น (Realtime Socket.IO + Redis) พร้อมระบบ **Elo Rating**

รองรับการล็อกอินด้วย OAuth 2.0 / OIDC (เช่น Auth0/Okta/Google) ผ่าน BFF cookie


## โครงสร้างโปรเจกต์
```bash
├─ api/                  # NestJS (REST + Socket.IO)
│  ├─ src/
│  ├─ migrations/        # node-pg-migrate
│  └─ package.json
├─ web/                  # Next.js (App Router) + Tailwind
│  ├─ src/
│  └─ package.json
└─ README.md / SPEC.md
```

## Prerequisites

- **Node.js** 18+ (แนะนำ 20+)
- **PostgreSQL** 14+ (มีสิทธิ์สร้าง DB/ตาราง)
- **Redis** 6+ (สำหรับ Socket.IO adapter ในโหมด Duel)
- บัญชี **OAuth/OIDC** (Auth0/Okta/Google ฯลฯ) – ใช้อย่างน้อย 1 provider

> ไม่อยากลง Postgres/Redis ในเครื่อง? ใช้ Docker ได้ (มีตัวอย่างด้านล่าง)


## 1) Clone & ติดตั้ง dependencies

```bash
git clone <YOUR_REPO_URL> ox-online
cd ox-online

# ติดตั้งแยกในแต่ละแพ็กเกจ
cd api && npm i && cd ..
cd web && npm i && cd ..
```

## 2) ตั้งค่า Environment Variables
### 2.1 Backend (api/.env)

สร้างไฟล์ api/.env:
```
# Server
PORT=3001
NODE_ENV=development

# PostgreSQL
DATABASE_URL=postgres://postgres:postgres@localhost:5432/ox_online

# Redis (สำหรับ Socket.IO adapter)
REDIS_URL=redis://localhost:6379

# OAuth/OIDC (เปลี่ยนเป็นค่าจริงของคุณ)
OIDC_ISSUER=https://YOUR_DOMAIN/.well-known/openid-configuration
OIDC_CLIENT_ID=YOUR_CLIENT_ID
OIDC_CLIENT_SECRET=YOUR_CLIENT_SECRET
OIDC_REDIRECT_URI=http://localhost:3001/api/auth/callback

# Cookie / CORS
COOKIE_DOMAIN=localhost
COOKIE_SECURE=false
CORS_ORIGIN=http://localhost:3000

# Elo
ELO_K_FACTOR=32
RANKED_COUNT_BOT=false   # ไม่ให้นับ Elo เมื่อเล่นกับบอท
```

| Callback URL ที่ต้องไปตั้งใน Provider: http://localhost:3001/api/auth/callback

| Allowed Logout/Return URLs: http://localhost:3000/

### 2.2 Frontend (web/.env.local)
สร้างไฟล์ web/.env.local:
```
NEXT_PUBLIC_API_BASE=http://localhost:3001
NEXT_PUBLIC_API_PREFIX=/api
NEXT_PUBLIC_WS_URL=http://localhost:3001
```
| ถ้า backend ไม่ได้ตั้ง global prefix /api ให้ตั้ง NEXT_PUBLIC_API_PREFIX= (ว่าง)

## 3) สร้างฐานข้อมูล & รัน Migration
ถ้าใช้ Docker ช่วยรัน Postgres/Redis:
```bash
cd api
docker-compose up -d
```

รัน migration (ที่โฟลเดอร์ api/):
```
cd api
export DATABASE_URL="postgres://postgres:dev@localhost:5432/ox" 
npx node-pg-migrate up
```

## 4) รัน Backend และ Frontend (โหมด dev)
เปิด 2 terminal:
<br>**Terminal A — Backend**
```
cd api
npm run start:dev
# เปิดที่ http://localhost:3001
```
<br>**Terminal B — Frontend**
```
cd web
npm run dev
# เปิดที่ http://localhost:3000
```
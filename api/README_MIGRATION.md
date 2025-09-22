## Database Migrations – OX Online (PostgreSQL + Node.js/NestJS)
เอกสารนี้อธิบาย “หลักการ กติกา และวิธีปฏิบัติ” เกี่ยวกับ Database Migrations สำหรับโปรเจกต์ OX Online ที่ใช้ PostgreSQL + Node.js/NestJS (Raw SQL ผ่าน pg) และเครื่องมือ migration คือ node-pg-migrate

---

### TL;DR (สำหรับทีมที่รีบ)
-	Migration = ชุดคำสั่ง “อัปเกรด/ดาวน์เกรด” โครงสร้าง/ข้อมูลในฐานข้อมูลแบบมีเวอร์ชัน
-	เก็บใน Git, รันผ่าน CI/CD, ทำให้ทุก environment (dev/staging/prod) เหมือนกันเป๊ะ และ ย้อนกลับได้
-	ใช้ node-pg-migrate เก็บไฟล์ที่ src/migrations/
-	สคริปต์สำคัญ:

```
npm run migrate:create <name>   # สร้างไฟล์ใหม่
npm run migrate:up              # อัปเกรดถึงล่าสุด
npm run migrate:down            # ย้อนกลับ 1 สเต็ป
npm run migrate:status          # ดูสถานะ migration
npm run db:seed                 # เติมข้อมูลตัวอย่าง (idempotent)
```
- กติกาหลัก: หนึ่งการเปลี่ยนต่อหนึ่งไฟล์, ใช้ Expand/Contract, ระวังงานใหญ่ (index/table rewrite), มีแผน backup/rollback เสมอ

---
### เป้าหมายของ Migration

1.	Consistency – ทุกสภาพแวดล้อมมีสคีมาตรงกัน
2.	Traceability – เปลี่ยนแปลงสคีมา/ข้อมูลเป็นโค้ดใน Git (review/PR/ประวัติครบ)
3.	Reliability – รันอัตโนมัติใน CI/CD ก่อน deploy; ถ้าพัง ให้ fail เร็ว
4.	Reversibility – มีทางย้อนกลับ (หรืออย่างน้อย forward-fix ที่ปลอดภัย)
---
### โครงสร้างโครงการที่เกี่ยวข้อง

```
api/
  src/
    migrations/          # ไฟล์ migration (TS)
    seeds/               # seed script (รันซ้ำได้)
    database/            # DbService/connection (pg Pool)
    ...
  scripts/               # สคริปต์เสริม (backup/restore ฯลฯ)
  .env                   # dev
  .env.staging           # staging
  .env.production        # production
```

### สคริปต์ใน package.json
```
{
  "scripts": {
    "migrate:create": "node-pg-migrate create -m src/migrations",
    "migrate:up": "node-pg-migrate up -m src/migrations -d $DATABASE_URL",
    "migrate:down": "node-pg-migrate down -m src/migrations -d $DATABASE_URL",
    "migrate:status": "node-pg-migrate status -m src/migrations -d $DATABASE_URL",
    "db:prepare": "dotenv -e .env -- npm run migrate:up",
    "db:seed": "ts-node src/seeds/seed.ts"
  }
}
```
| หมายเหตุ: ต้องมี dotenv-cli และ ts-node ใน devDependencies
---
### Environment & Secrets
- ค่ามาตรฐาน (ตัวอย่าง dev):
```
DATABASE_URL=postgres://postgres:dev@localhost:5432/ox
SESSION_SECRET=dev-secret-change-me
```

- แยกไฟล์ .env.test, .env.staging, .env.production
- ใน CI/Prod ควรอ่าน DATABASE_URL จาก Secret ไม่ hard-code

---
### สิทธิ์ผู้ใช้ DB (ปลอดภัยขึ้น)
แยก “2 บัญชี” ให้ชัดเจน:
- Migrator user – สิทธิ์ DDL (สร้าง/แก้ตาราง/ดัชนี) ใช้เฉพาะตอนรัน migration
- App user – สิทธิ์ CRUD ปกติ ใช้รันแอปตอน production

ตัวอย่าง SQL ตั้งสิทธิ์ (รันครั้งแรกด้วย superuser):
```
CREATE ROLE ox_migrator LOGIN PASSWORD '***';
GRANT ALL PRIVILEGES ON DATABASE ox TO ox_migrator;

CREATE ROLE ox_app LOGIN PASSWORD '***';

GRANT USAGE ON SCHEMA public TO ox_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ox_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ox_app;
```
CI/Prod: ใช้ ox_migrator สำหรับขั้น migrate; runtime แอปใช้ ox_app

---

### สร้างไฟล์ Migration แรก (Baseline)

ไฟล์ตัวอย่าง src/migrations/1700000000000_init.ts
```
import { MigrationBuilder } from 'node-pg-migrate';
export const shorthands = undefined;

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createTable('users', {
    id: 'id',
    email: { type: 'varchar(255)', notNull: true, unique: true },
    display_name: { type: 'varchar(100)' },
    elo_rating: { type: 'integer', notNull: true, default: 1000 },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });

  pgm.createTable('matches', {
    id: 'id',
    status: { type: 'varchar(20)', notNull: true }, // pending/playing/finished
    created_by: { type: 'integer', notNull: true, references: 'users' },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });

  pgm.createTable('match_participants', {
    match_id: { type: 'integer', notNull: true, references: 'matches', onDelete: 'cascade' },
    user_id:  { type: 'integer', notNull: true, references: 'users', onDelete: 'cascade' },
    side:     { type: 'char(1)', notNull: true }, // 'X' | 'O'
  });
  pgm.addConstraint('match_participants', 'match_participants_pk', {
    primaryKey: ['match_id', 'user_id'],
  });
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('match_participants');
  pgm.dropTable('matches');
  pgm.dropTable('users');
}
```

---
### การตั้งชื่อ & กติกาไฟล์ Migration
- หนึ่งการเปลี่ยนต่อหนึ่งไฟล์ (อ่านง่าย ย้อนง่าย)
- ตั้งชื่อ YYYYMMDDHHmmss_snake_case_title.ts เช่น:
- 20250920_add_elo_to_users.ts
- 20250922_create_idx_matches_created_at.ts
- ใส่คอมเมนต์สั้น ๆ อธิบายสาเหตุ/ความเสี่ยง
- ค่าเริ่มต้นใช้ ทรานแซกชัน; ถ้าต้อง CREATE INDEX CONCURRENTLY ให้ระบุ:

```
export const noTransaction = true;
```
---

### รูปแบบการเปลี่ยนสคีมาที่แนะนำ (Expand/Contract)

เป้าหมาย: ปล่อยของแบบ zero/minimal downtime และ backward-compatible

1.	Expand – เพิ่มคอลัมน์/ตารางใหม่ (อนุญาต null ชั่วคราว)
2.	Backfill – เติมค่าลงข้อมูลเดิมเป็น batch (ระวัง lock/impact)
3.	Switch – อัปเดตโค้ดแอปให้ใช้ของใหม่ (dual-read/write ชั่วคราวถ้าจำเป็น)
4.	Contract – ตั้ง NOT NULL/ลบของเก่า ใน release ถัดไป เมื่อมั่นใจ

ตัวอย่าง: เพิ่ม elo_rating ให้ users
```
// up()
pgm.addColumn('users', {
  elo_rating: { type: 'integer', notNull: false, default: 1000 },
});
// (ถ้าต้อง backfill เพิ่มเติมให้ใช้ pgm.sql(...))
// release ถัดไปค่อย set NOT NULL ถ้ามั่นใจ

// down()
pgm.dropColumn('users', 'elo_rating');
```
---

### งานที่มีความเสี่ยงสูง (ต้องระวังเป็นพิเศษ)
- สร้างดัชนีบนตารางใหญ่ – ใช้ CREATE INDEX CONCURRENTLY + แยกไฟล์ noTransaction = true
- ALTER TYPE/ENUM/PRIMARY KEY – ตรวจผลกระทบ, ทดสอบบน backup/staging ก่อน
- ตาราง rewrite ทั้งใบ (เช่น เพิ่ม/ลบคอลัมน์บางชนิด) – วางแผน downtime หรือใช้เทคนิค online migration
- Data migration ขนาดใหญ่ – แบ่ง batch, ใช้ lock น้อยที่สุด, monitor I/O/VACUUM

ตัวอย่าง index แบบ concurrent:
```
export const noTransaction = true;
export async function up(pgm) {
  pgm.createIndex('matches', 'created_at', {
    name: 'idx_matches_created_at',
    concurrently: true,
    ifNotExists: true,
  });
}
export async function down(pgm) {
  pgm.dropIndex('matches', 'created_at', {
    name: 'idx_matches_created_at',
    concurrently: true,
  });
}
```

---

### Seed (ข้อมูลตัวอย่าง)
- ควร idempotent (รันซ้ำผลเท่าเดิม) เช่น ใช้ ON CONFLICT DO UPDATE
- แยกไฟล์จาก migration เพื่อไม่ปนกันระหว่างโครงสร้าง vs ข้อมูลตัวอย่าง

ตัวอย่าง src/seeds/seed.ts
```
import 'dotenv/config';
import { Pool } from 'pg';

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(
    `INSERT INTO users (email, display_name)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET display_name = EXCLUDED.display_name`,
    ['demo@example.com', 'demo'],
  );
  await pool.end();
  console.log('Seed done');
}
main().catch((e) => { console.error(e); process.exit(1); });
```

---

### เวิร์กโฟลว์ Dev/CI/Prod

#### Dev (โลคัล)
```
npm run migrate:create add_users_table
# เติม up()/down() ให้เรียบร้อย
npm run migrate:up
npm run migrate:status
npm run db:seed
```

#### CI (PR/merge)
1.	Spin Postgres (Docker service)
2.	export DATABASE_URL (ใช้ migrator user)
3.	npm run migrate:up → npm test
4.	ถ้าไม่ผ่าน ให้ fail PR

#### Prod (Kubernetes/K3s)
- รัน migration เป็น Kubernetes Job แยกก่อน deploy แอป
- Job ใช้ image เดียวกับแอป แต่ command เป็น npm run migrate:up
- รอ Job สำเร็จ แล้วค่อย rollout Deployment ของ API/Web

ตัวอย่าง Job (ย่อ):
```
apiVersion: batch/v1
kind: Job
metadata:
  name: ox-migrate
spec:
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: ghcr.io/you/ox-api:TAG
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef: { name: ox-db, key: MIGRATOR_URL }
          command: ["npm","run","migrate:up"]
```

---

### Backup & Rollback Playbook
- ก่อนรัน migration เสี่ยงสูง – ทำ snapshot/pg_dump
- ถ้าเกิดเหตุ:
  1.	Schema ผิด – พิจารณา migrate:down (ถ้าปลอดภัย)
  2.	Data เสีย – pg_restore จาก backup ล่าสุด (ทดสอบก่อนเสมอ)
- หลักทั่วไป: ผลิตภัณฑ์จริงมักเน้น forward-fix มากกว่า down migration บนข้อมูลจริง

### Checklist ก่อน merge:
- backward-compatible?
- ต้อง backfill ไหม? ขั้นตอน/เวลา/monitor?
- มีแผน backup/rollback ชัดเจน?

---

### แนวปฏิบัติที่ดี (Best Practices)
- ใช้ parameterized SQL เสมอ ($1, $2, ...) เพื่อกัน SQL injection
- Document ทุก migration: “ทำอะไร/ทำไม/ผลกระทบ/วิธีทดสอบ”
- แยก schema change กับ data migration ถ้าเป็นไปได้
- ใช้ feature flag / dual-read-write สำหรับการย้ายข้อมูลใหญ่ ๆ
- Review ชื่อดัชนี/constraint ให้สื่อความหมาย และสอดคล้องกับ style team
- Monitor หลังรัน: คอยดู lock, long running queries, vacuum/analyze

---

### Troubleshooting ทั่วไป
- relation already exists – ตรวจชื่อซ้ำ/ใช้ ifNotExists
- cannot run inside a transaction block – ใช้ export const noTransaction = true; (เช่น CONCURRENTLY)
- lock wait timeout – ตรวจสอบกระบวนการอื่นที่ล็อก; เลือกช่วงที่โหลดต่ำ; แยก batch
- permission denied – เช็คว่าขั้น migrate ใช้ migrator user

---

### FAQ
```
Q: จำเป็นต้องมี down migration ไหม?
A: ควรมีสำหรับ dev/staging; บน prod หลายทีมใช้ forward-fix + backup/restore แทนการ down ที่เสี่ยง
```
```
Q: ทำไมต้องแยก migrator vs app user?
A: ลดความเสี่ยง แอป runtime ไม่ควรมีสิทธิ์เปลี่ยนสคีมา
```
```
Q: ใช้ ORM ได้ไหม?
A: โปรเจกต์นี้ใช้ Raw SQL + pg; ถ้าใช้ ORM ก็ยังควรมี migration เช่นกัน (หลีกเลี่ยง synchronize: true บน prod)
```
```
Q: ต้องทำ seed ทุกครั้งไหม?
A: seed ควร idempotent รันซ้ำได้ตามต้องการ โดยเฉพาะ dev/staging
```
---

### ภาคผนวก – Template ไฟล์ Migration (แนะนำวางใน snippets)
```
import { MigrationBuilder } from 'node-pg-migrate';
export const shorthands = undefined;
// export const noTransaction = true; // เปิดเมื่อจำเป็นเท่านั้น

export async function up(pgm: MigrationBuilder): Promise<void> {
  // TODO: schema/data change ไปข้างหน้า
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  // TODO: ย้อนกลับอย่างระมัดระวัง (หรือคอมเมนต์เหตุผลถ้าย้อนจริงไม่ได้)
}
```

---

### ผู้ดูแลเอกสาร
- เจ้าของโมดูล: Platform/API
- อัปเดตล่าสุด: 20 Sep 2025
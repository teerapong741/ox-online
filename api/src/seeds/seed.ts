import 'dotenv/config';
import { Pool } from 'pg';

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(
    `
      INSERT INTO users (email, display_name)
      VALUES ($1, $2)
      ON CONFLICT (email) DO UPDATE SET display_name = EXCLUDED.display_name
    `,
    ['demo@example.com', 'demo'],
  );
  await pool.end();
  console.log('Seed done');
}
main().catch((e) => { console.error(e); process.exit(1); });
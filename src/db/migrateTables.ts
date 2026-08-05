import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

export async function createAllDatabaseTables() {
  console.log('🔗 Connecting to PostgreSQL database to verify schema tables...');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  try {
    const client = await pool.connect();
    console.log('✅ Connected to PostgreSQL database!');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        u_id SERIAL PRIMARY KEY,
        "fullName" VARCHAR(225) NOT NULL,
        email VARCHAR(225) NOT NULL UNIQUE,
        password VARCHAR(225) NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS folders (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        color VARCHAR(50) NOT NULL DEFAULT '#C94A3C',
        "parentId" INTEGER REFERENCES folders(id) ON DELETE CASCADE,
        starred VARCHAR(10) NOT NULL DEFAULT 'false',
        "userId" INTEGER NOT NULL REFERENCES users(u_id),
        "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS experiments (
        id SERIAL PRIMARY KEY,
        title VARCHAR(225) NOT NULL,
        hypothesis TEXT,
        materials TEXT,
        protocol TEXT,
        observations TEXT,
        results TEXT,
        status VARCHAR(20) NOT NULL DEFAULT 'planned',
        blocks TEXT,
        "canvasJson" TEXT,
        subject VARCHAR(255),
        "userId" INTEGER NOT NULL REFERENCES users(u_id),
        "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
        "aiInsight" TEXT,
        "aiInsightUpdatedAt" TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS experiment_chats (
        id SERIAL PRIMARY KEY,
        "experimentId" INTEGER NOT NULL REFERENCES experiments(id) ON DELETE CASCADE,
        "userId" INTEGER NOT NULL REFERENCES users(u_id) ON DELETE CASCADE,
        messages JSONB NOT NULL DEFAULT '[]'::jsonb,
        summarized BOOLEAN NOT NULL DEFAULT FALSE,
        "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
        "lastActiveAt" TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id SERIAL PRIMARY KEY,
        token VARCHAR(255) NOT NULL,
        "userId" INTEGER NOT NULL REFERENCES users(u_id),
        "familyId" VARCHAR(255) NOT NULL,
        "usedAt" TIMESTAMP,
        "expiresAt" TIMESTAMP NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id SERIAL PRIMARY KEY,
        "userId" INTEGER NOT NULL REFERENCES users(u_id),
        title VARCHAR(255),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        "conversationId" INTEGER NOT NULL REFERENCES conversations(id),
        role VARCHAR(255) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    console.log('✅ ALL DATABASE TABLES (users, folders, experiments, experiment_chats, refresh_tokens, conversations, messages) ARE READY!');
    client.release();
    pool.end();
  } catch (err: any) {
    console.error('⚠️ PostgreSQL connection/migration status:', err.message);
    pool.end();
  }
}

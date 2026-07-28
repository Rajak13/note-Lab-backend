/// <reference types="node" />
import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Tell Drizzle Kit where to find the schema and where to connect
export default defineConfig({
  out: './drizzle',
  schema: './src/db/schema.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';

// Create and export the database connection for use across the app
export const db = drizzle(process.env.DATABASE_URL!)
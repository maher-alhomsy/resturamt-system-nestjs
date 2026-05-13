import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';
import { NeonDatabase } from 'drizzle-orm/neon-serverless';

export const db = drizzle(process.env.DATABASE_URL!);

export type DrizzleDB = NeonDatabase<typeof schema>;

export * from './schema';

import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/alifeo_venues?replicaSet=rs0'),
  USE_IN_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SEED_ON_EMPTY: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  JWT_ACCESS_SECRET: z.string().default('dev-only-access-secret-change-in-production-32chars'),
  JWT_REFRESH_SECRET: z.string().default('dev-only-refresh-secret-change-in-production-32chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(20).default(5),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),
  SEED_DEMO_PASSWORD: z.string().optional()
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const config = parsed.data;

if (config.NODE_ENV === 'production') {
  if (
    config.JWT_ACCESS_SECRET.startsWith('dev-only-') ||
    config.JWT_ACCESS_SECRET.length < 32 ||
    config.JWT_REFRESH_SECRET.startsWith('dev-only-') ||
    config.JWT_REFRESH_SECRET.length < 32
  ) {
    throw new Error('Production environment requires strong JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (min 32 chars).');
  }
  if (config.USE_IN_MEMORY_DB) {
    throw new Error('USE_IN_MEMORY_DB cannot be enabled in production.');
  }
}

export const env = config;

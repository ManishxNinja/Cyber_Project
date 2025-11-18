import dotenv from 'dotenv';
import assert from 'node:assert';

dotenv.config();

const requiredEnv = [
  'JWT_ISSUER',
  'JWT_AUDIENCE',
  'JWT_PRIVATE_KEY',
  'JWT_PUBLIC_KEY',
  'COOKIE_SECRET',
];

for (const key of requiredEnv) {
  assert(
    process.env[key],
    `Missing required environment variable: ${key}`,
  );
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT ?? 4000),
  HOST: process.env.HOST ?? '0.0.0.0',
  JWT_ISSUER: process.env.JWT_ISSUER!,
  JWT_AUDIENCE: process.env.JWT_AUDIENCE!,
  JWT_PRIVATE_KEY: process.env.JWT_PRIVATE_KEY!,
  JWT_PUBLIC_KEY: process.env.JWT_PUBLIC_KEY!,
  ACCESS_TOKEN_TTL: process.env.ACCESS_TOKEN_TTL ?? '10m',
  REFRESH_TOKEN_TTL: process.env.REFRESH_TOKEN_TTL ?? '30d',
  COOKIE_SECRET: process.env.COOKIE_SECRET!,
  COOKIE_DOMAIN: process.env.COOKIE_DOMAIN,
  COOKIE_SECURE: process.env.COOKIE_SECURE !== 'false',
  TRUST_PROXY: process.env.TRUST_PROXY === 'true',
  LOG_FORMAT: process.env.LOG_FORMAT ?? 'combined',
  MFA_ENFORCED: process.env.MFA_ENFORCED === 'true',
  WEB_ORIGIN: process.env.WEB_ORIGIN ?? 'https://localhost:3000',
};





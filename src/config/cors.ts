import { CorsOptions } from 'cors';
import { env } from './env';

const DEFAULT_FRONTEND_ORIGINS = [
  'https://sriwedari-app-flutter.vercel.app',
  'https://sriwedari-app-flutter-*.vercel.app',
];

const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function matchesOriginRule(origin: string, rule: string): boolean {
  if (rule === '*' || rule === origin) return true;
  if (rule.includes('*')) {
    const escaped = rule
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\\\*/g, '[a-zA-Z0-9-]+');
    return new RegExp(`^${escaped}$`).test(origin);
  }
  return false;
}

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    if (
      allowedOrigins.some((rule) => matchesOriginRule(origin, rule)) ||
      DEFAULT_FRONTEND_ORIGINS.some((rule) => matchesOriginRule(origin, rule)) ||
      origin.includes('localhost') ||
      origin.includes('127.0.0.1')
    ) {
      return callback(null, true);
    }
    return callback(null, env.NODE_ENV !== 'production');
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Sriwedari-Scope',
    'Accept',
  ],
};

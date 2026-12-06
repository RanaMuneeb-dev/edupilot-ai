import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function getEnv(key: string, defaultValue = ''): string {
  return process.env[key]?.trim() || defaultValue;
}

export const env = {
  port: parseInt(getEnv('PORT', '5000'), 10),
  nodeEnv: getEnv('NODE_ENV', 'development'),
  frontendUrl: getEnv('FRONTEND_URL', 'http://localhost:5173'),
  mongodbUri: getEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/edupilot_ai'),
  useMemoryDb: getEnv('USE_MEMORY_DB', 'false').toLowerCase() === 'true',
  jwtSecret: getEnv('JWT_SECRET', ''),
  jwtExpiresIn: getEnv('JWT_EXPIRES_IN', '7d'),
  aiProvider: getEnv('AI_PROVIDER', 'gemini').toLowerCase(),
  aiApiKey: getEnv('AI_API_KEY', ''),
  aiModel: getEnv('AI_MODEL', 'gemini-2.5-flash'),
  aiBaseUrl: getEnv('AI_BASE_URL', ''),
  embeddingProvider: getEnv('EMBEDDING_PROVIDER', 'gemini').toLowerCase(),
  embeddingApiKey: getEnv('EMBEDDING_API_KEY', ''),
  embeddingModel: getEnv('EMBEDDING_MODEL', 'text-embedding-004'),
  embeddingBaseUrl: getEnv('EMBEDDING_BASE_URL', ''),
  maxUploadSizeMb: parseInt(getEnv('MAX_UPLOAD_SIZE_MB', '15'), 10),
  aiMaxRequestsPerUserHour: parseInt(getEnv('AI_MAX_REQUESTS_PER_USER_HOUR', '60'), 10),
};

export function validateSecurityConfig(): void {
  if (!env.jwtSecret) {
    if (env.nodeEnv === 'production') {
      throw new Error('FATAL: JWT_SECRET environment variable must be configured in production.');
    }
    console.warn(
      '[EduPilot Security Warning] JWT_SECRET is not set in .env. Using an ephemeral development secret (sessions will reset on server restart).'
    );
  }
}

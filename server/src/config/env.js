// Loads settings from the .env file into process.env and gathers them in one object.
import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  isProduction: nodeEnv === 'production',
  mongoUri: process.env.MONGODB_URI || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 12,
  loginRateLimit: Number(process.env.LOGIN_RATE_LIMIT) || 10,
  seedDemoPassword: process.env.SEED_DEMO_PASSWORD || '',
};

// Called by server.js at startup: stop early with a clear message instead of running insecurely.
export function assertRequiredEnv() {
  const problems = [];
  if (!env.mongoUri) problems.push('MONGODB_URI is missing.');
  if (env.jwtSecret.length < 32) problems.push('JWT_SECRET is missing or shorter than 32 characters.');
  if (problems.length) {
    console.error('Configuration problem in server/.env:\n - ' + problems.join('\n - '));
    console.error('See server/.env.example and the README section "Create your environment file".');
    process.exit(1);
  }
}

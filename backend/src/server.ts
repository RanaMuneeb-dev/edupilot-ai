import { env, validateSecurityConfig } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';

async function startServer() {
  validateSecurityConfig();
  await connectDatabase();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[EduPilot AI] Backend listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[EduPilot AI] Failed to start server:', err);
  process.exit(1);
});

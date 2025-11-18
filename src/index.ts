import { createServer } from './server';
import { env } from './config/env';
import { logger } from './utils/logger';

async function start() {
  const app = await createServer();
  app.listen(env.PORT, env.HOST, () => {
    logger.info(
      { port: env.PORT, host: env.HOST },
      'Authentication service listening',
    );
  });
}

start().catch((error) => {
  logger.fatal(error, 'Failed to start authentication service');
  process.exit(1);
});





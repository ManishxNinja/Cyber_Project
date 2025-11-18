import express, { Application } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import csrf from 'csurf';
import { env } from './config/env';
import { router as authRouter } from './routes/authRoutes';
import { errorHandler } from './middleware/errorHandler';
import { attachRequestContext } from './middleware/requestContext';

const csrfProtection = csrf({
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.COOKIE_SECURE,
  },
});

export async function createServer(): Promise<Application> {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'frame-ancestors': ["'none'"],
          'script-src': ["'self'"],
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(env.COOKIE_SECRET));
  app.use(morgan(env.LOG_FORMAT));
  app.use(attachRequestContext);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/oauth', authRouter);

  // Enable CSRF protection for state-changing routes
  app.use(csrfProtection);

  app.use(errorHandler);

  return app;
}


import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from '../config/env.js';
import { router } from '../routes/index.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_URL
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan('combined'));
  app.use('/api', router);
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(error);
    res.status(500).json({
      message: error.message || 'Internal server error'
    });
  });

  return app;
}

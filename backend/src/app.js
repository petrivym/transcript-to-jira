import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFound } from './middleware/not-found.js';
import { healthRouter } from './routes/health.routes.js';
import { jiraRouter } from './routes/jira.routes.js';
import { meetingRouter } from './routes/meeting.routes.js';

export const createApp = () => {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_ORIGIN,
    }),
  );
  app.use(express.json({ limit: env.TRANSCRIPT_MAX_FILE_SIZE_BYTES }));

  app.use('/api/health', healthRouter);
  app.use('/api/meetings', meetingRouter);
  app.use('/api/integrations/jira', jiraRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

export const app = createApp();

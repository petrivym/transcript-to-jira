import { Router } from 'express';
import { analyzeMeetingHandler } from '../controllers/meeting.controller.js';

export const meetingRouter = Router();

meetingRouter.post('/analyze', analyzeMeetingHandler);

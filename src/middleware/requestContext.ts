import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface RequestContext {
  requestId: string;
  startTime: number;
}

declare module 'express-serve-static-core' {
  interface Request {
    context: RequestContext;
  }
}

export function attachRequestContext(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const requestId = req.get('x-request-id') ?? randomUUID();
  req.context = {
    requestId,
    startTime: performance.now(),
  };
  logger.debug({ requestId, path: req.path }, 'Incoming request');
  next();
}


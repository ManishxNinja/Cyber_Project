import { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger';

interface HttpError extends Error {
  status?: number;
  code?: string;
}

export function errorHandler(
  error: HttpError,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  const status = error.status ?? 500;
  logger.error(
    {
      err: error,
      requestId: req.context?.requestId,
    },
    'Unhandled error',
  );

  res.status(status).json({
    error: {
      message:
        status === 500 ? 'Internal server error' : error.message,
      code: error.code ?? 'internal_error',
      requestId: req.context?.requestId,
    },
  });
}





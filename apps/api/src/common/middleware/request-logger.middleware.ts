import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

/**
 * Logs concise HTTP request summaries (method, path, status, latency).
 * Intentionally omits headers, cookies, bodies, and query values to prevent
 * logging passwords, JWTs, database URLs, or personal data.
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(request: Request, response: Response, next: NextFunction): void {
    const start = Date.now();
    const { method, baseUrl, path } = request;
    const routePath = `${baseUrl || ''}${path || ''}` || request.url.split('?')[0];

    response.on('finish', () => {
      const durationMs = Date.now() - start;
      const { statusCode } = response;
      const line = `${method} ${routePath} ${statusCode} ${durationMs}ms`;

      if (statusCode >= 500) {
        this.logger.error(line);
      } else if (statusCode >= 400) {
        this.logger.warn(line);
      } else {
        this.logger.log(line);
      }
    });

    next();
  }
}

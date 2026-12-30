import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { mapPrismaConnectionError } from '../../prisma/prisma-error.util';
import { ApiErrorResponse } from '../utils/api-response';

/**
 * Global exception filter returning a consistent error envelope while
 * preventing stack traces or internal database errors from leaking in production.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const isProduction = process.env.NODE_ENV === 'production';

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected server error occurred';
    let code = 'INTERNAL_SERVER_ERROR';
    let details: string[] | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      code = HttpStatus[statusCode] ?? 'HTTP_EXCEPTION';

      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const body = exceptionResponse as Record<string, unknown>;
        if (Array.isArray(body.message)) {
          message = 'Validation failed';
          details = body.message.map((item) => String(item));
        } else if (typeof body.message === 'string') {
          message = body.message;
        }
        if (typeof body.error === 'string' && body.error.trim().length > 0) {
          code = body.error.toUpperCase().replace(/\s+/g, '_');
        }
      }
    } else {
      const prismaError = mapPrismaConnectionError(exception);
      if (prismaError) {
        statusCode = prismaError.statusCode;
        code = prismaError.code;
        message = prismaError.message;
        this.logger.error(
          `Database error (${prismaError.code}) on ${request.method} ${request.path}`,
        );
      } else if (!isProduction && exception instanceof Error) {
        // Log details server-side only; never return stack traces in responses.
        this.logger.error(
          `Unhandled error on ${request.method} ${request.path}: ${exception.message}`,
          exception.stack,
        );
      } else {
        const errorMessage =
          exception instanceof Error ? exception.message : 'Unknown error';
        this.logger.error(
          `Unhandled server error on ${request.method} ${request.path}: ${errorMessage}`,
        );
      }
    }

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR && exception instanceof HttpException) {
      this.logger.error(
        `HTTP ${statusCode} on ${request.method} ${request.path}: ${message}`,
      );
    }

    const payload: ApiErrorResponse = {
      success: false,
      message,
      error: {
        code,
        statusCode,
        ...(details && details.length > 0 ? { details } : {}),
      },
      path: request.originalUrl ?? request.url,
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(payload);
  }
}

import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface SafePrismaError {
  statusCode: HttpStatus;
  code: string;
  message: string;
}

const PRISMA_ERROR_MAP: Record<string, SafePrismaError> = {
  P1001: {
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
    code: 'DATABASE_UNREACHABLE',
    message: 'Database service is currently unavailable',
  },
  P1002: {
    statusCode: HttpStatus.GATEWAY_TIMEOUT,
    code: 'DATABASE_TIMEOUT',
    message: 'Database connection timed out',
  },
  P1003: {
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
    code: 'DATABASE_NOT_FOUND',
    message: 'Database service is currently unavailable',
  },
  P1008: {
    statusCode: HttpStatus.GATEWAY_TIMEOUT,
    code: 'DATABASE_OPERATION_TIMEOUT',
    message: 'Database operation timed out',
  },
  P1017: {
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
    code: 'DATABASE_CONNECTION_CLOSED',
    message: 'Database connection was interrupted',
  },
};

/**
 * Extracts a Prisma error code safely if present, without exposing SQL,
 * hostnames, credentials, or stack traces.
 */
export function getPrismaErrorCode(error: unknown): string | undefined {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code;
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return error.errorCode;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }
  return undefined;
}

export function mapPrismaConnectionError(
  error: unknown,
): SafePrismaError | null {
  const code = getPrismaErrorCode(error);
  if (!code) {
    return null;
  }
  return PRISMA_ERROR_MAP[code] ?? null;
}

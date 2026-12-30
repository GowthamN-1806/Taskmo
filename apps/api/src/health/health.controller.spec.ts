import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { HealthController } from './health.controller';
import type { PrismaService } from '../prisma/prisma.service';

function createMockResponse() {
  let statusCode = 200;
  return {
    get statusCode() {
      return statusCode;
    },
    res: {
      status(code: number) {
        statusCode = code;
        return this;
      },
    } as unknown as Response,
  };
}

describe('HealthController', () => {
  it('returns 200 with ok and database connected when DB is reachable', async () => {
    const prismaMock = {
      isDatabaseConnected: async () => true,
    } as unknown as PrismaService;

    const controller = new HealthController(prismaMock);
    const mock = createMockResponse();

    const result = await controller.getHealth(mock.res);

    assert.equal(mock.statusCode, HttpStatus.OK);
    assert.equal(result.success, true);
    assert.equal(result.message, 'TaskFlow API is healthy');
    assert.equal(result.data.status, 'ok');
    assert.equal(result.data.database, 'connected');
  });

  it('returns 503 with degraded and database disconnected when DB is unreachable', async () => {
    const prismaMock = {
      isDatabaseConnected: async () => false,
    } as unknown as PrismaService;

    const controller = new HealthController(prismaMock);
    const mock = createMockResponse();

    const result = await controller.getHealth(mock.res);

    assert.equal(mock.statusCode, HttpStatus.SERVICE_UNAVAILABLE);
    assert.equal(result.success, false);
    assert.equal(result.message, 'Database connection unavailable');
    assert.equal(result.data.status, 'degraded');
    assert.equal(result.data.database, 'disconnected');
  });
});

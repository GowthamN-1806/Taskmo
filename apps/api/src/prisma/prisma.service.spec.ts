import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HttpStatus } from '@nestjs/common';
import { PrismaModule } from './prisma.module';
import { PrismaService } from './prisma.service';
import { mapPrismaConnectionError } from './prisma-error.util';

describe('PrismaModule', () => {
  it('registers and exports PrismaService as a global module', () => {
    const isGlobal = Reflect.getMetadata('__module:global__', PrismaModule);
    const providers = Reflect.getMetadata('providers', PrismaModule);
    const exportsMeta = Reflect.getMetadata('exports', PrismaModule);

    assert.equal(isGlobal, true);
    assert.deepEqual(providers, [PrismaService]);
    assert.deepEqual(exportsMeta, [PrismaService]);
  });
});

describe('PrismaService lifecycle and health check', () => {
  it('calls $connect on onModuleInit and $disconnect on onModuleDestroy', async () => {
    const service = new PrismaService();
    let connectCalled = false;
    let disconnectCalled = false;

    service.$connect = async () => {
      connectCalled = true;
    };
    service.$disconnect = async () => {
      disconnectCalled = true;
    };

    await service.onModuleInit();
    await service.onModuleDestroy();

    assert.equal(connectCalled, true);
    assert.equal(disconnectCalled, true);
  });

  it('rethrows startup connection failures safely', async () => {
    const service = new PrismaService();
    const err = Object.assign(new Error('secret-host-ref'), { code: 'P1001' });

    service.$connect = async () => {
      throw err;
    };

    await assert.rejects(async () => service.onModuleInit(), err);
  });

  it('returns true when SELECT 1 succeeds', async () => {
    const service = new PrismaService();
    service.$queryRaw = (async () => [{ '?column?': 1 }]) as typeof service.$queryRaw;

    const connected = await service.isDatabaseConnected();
    assert.equal(connected, true);
  });

  it('returns false without throwing when SELECT 1 fails', async () => {
    const service = new PrismaService();
    service.$queryRaw = (async () => {
      throw Object.assign(new Error('password=never-leak'), { code: 'P1001' });
    }) as typeof service.$queryRaw;

    const connected = await service.isDatabaseConnected();
    assert.equal(connected, false);
  });
});

describe('mapPrismaConnectionError', () => {
  it('maps P1001, P1002, P1003, P1008, and P1017 to safe HTTP responses', () => {
    assert.equal(
      mapPrismaConnectionError({ code: 'P1001' })?.statusCode,
      HttpStatus.SERVICE_UNAVAILABLE,
    );
    assert.equal(
      mapPrismaConnectionError({ code: 'P1002' })?.statusCode,
      HttpStatus.GATEWAY_TIMEOUT,
    );
    assert.equal(
      mapPrismaConnectionError({ code: 'P1003' })?.statusCode,
      HttpStatus.SERVICE_UNAVAILABLE,
    );
    assert.equal(
      mapPrismaConnectionError({ code: 'P1008' })?.statusCode,
      HttpStatus.GATEWAY_TIMEOUT,
    );
    assert.equal(
      mapPrismaConnectionError({ code: 'P1017' })?.statusCode,
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  });

  it('returns null for non-connection or unknown errors', () => {
    assert.equal(mapPrismaConnectionError(new Error('generic error')), null);
    assert.equal(mapPrismaConnectionError({ code: 'P2002' }), null);
  });
});

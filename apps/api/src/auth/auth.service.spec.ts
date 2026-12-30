import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ClientType } from '@taskflow/shared';
import * as bcrypt from 'bcrypt';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import type { TokenService } from './token.service';

function createTokenServiceMock(): TokenService {
  let seq = 0;
  return {
    accessTokenExpiresIn: '15m',
    get refreshTokenExpiresAt() {
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    },
    signAccessToken: (payload) => `jwt.${payload.sub}.${payload.sid}`,
    generateRefreshToken: () => `raw-refresh-${++seq}-abcdefghijklmnopqrstuvwxyz`,
    hashRefreshToken: (raw) => `hash:${raw}`,
  } as TokenService;
}

describe('AuthService', () => {
  it('normalizes email, hashes password with bcrypt, and creates a session on register', async () => {
    let savedEmail = '';
    let savedPasswordHash = '';
    const prismaMock = {
      user: {
        findUnique: async () => null,
        create: async ({ data }: { data: { fullName: string; email: string; passwordHash: string } }) => {
          savedEmail = data.email;
          savedPasswordHash = data.passwordHash;
          return {
            id: 'u-1',
            fullName: data.fullName,
            email: data.email,
            createdAt: new Date('2026-12-30T00:00:00.000Z'),
          };
        },
      },
      session: {
        create: async () => ({ id: 's-1' }),
      },
    } as unknown as PrismaService;

    const service = new AuthService(prismaMock, createTokenServiceMock());
    const result = await service.register(
      {
        fullName: '  Alex Rivera  ',
        email: '  Alex@Example.COM ',
        password: 'StrongPassword123!',
      },
      ClientType.MOBILE,
    );

    assert.equal(savedEmail, 'alex@example.com');
    assert.notEqual(savedPasswordHash, 'StrongPassword123!');
    assert.equal(await bcrypt.compare('StrongPassword123!', savedPasswordHash), true);
    assert.equal(result.response.user.email, 'alex@example.com');
    assert.equal(result.response.user.fullName, 'Alex Rivera');
    assert.equal('passwordHash' in result.response.user, false);
    assert.ok(result.response.refreshToken);
  });

  it('throws ConflictException on duplicate email during register', async () => {
    const prismaMock = {
      user: {
        findUnique: async () => ({ id: 'existing-id' }),
      },
    } as unknown as PrismaService;

    const service = new AuthService(prismaMock, createTokenServiceMock());
    await assert.rejects(
      async () =>
        service.register({
          fullName: 'Test User',
          email: 'dup@example.com',
          password: 'StrongPassword123!',
        }),
      ConflictException,
    );
  });

  it('returns generic UnauthorizedException for invalid password on login', async () => {
    const passwordHash = await bcrypt.hash('CorrectPassword123!', 4);
    const prismaMock = {
      user: {
        findUnique: async () => ({
          id: 'u-1',
          fullName: 'Test',
          email: 'test@example.com',
          passwordHash,
          createdAt: new Date(),
        }),
      },
    } as unknown as PrismaService;

    const service = new AuthService(prismaMock, createTokenServiceMock());
    await assert.rejects(
      async () =>
        service.login({
          email: 'test@example.com',
          password: 'WrongPassword!',
          clientType: ClientType.WEB,
        }),
      (err: unknown) =>
        err instanceof UnauthorizedException &&
        err.message === 'Invalid email or password',
    );
  });

  it('omits refreshToken from response body for web login', async () => {
    const passwordHash = await bcrypt.hash('CorrectPassword123!', 4);
    const prismaMock = {
      user: {
        findUnique: async () => ({
          id: 'u-1',
          fullName: 'Test',
          email: 'test@example.com',
          passwordHash,
          createdAt: new Date(),
        }),
      },
      session: {
        create: async () => ({ id: 's-1' }),
      },
    } as unknown as PrismaService;

    const service = new AuthService(prismaMock, createTokenServiceMock());
    const result = await service.login({
      email: 'test@example.com',
      password: 'CorrectPassword123!',
      clientType: ClientType.WEB,
    });

    assert.equal(result.response.refreshToken, undefined);
    assert.ok(result.refreshToken);
  });

  it('rotates refresh token and revokes the previous session row', async () => {
    let revokedSessionId = '';
    let replacedBy = '';
    const prismaMock = {
      session: {
        findUnique: async () => ({
          id: 's-old',
          userId: 'u-1',
          familyId: 'fam-1',
          clientType: 'MOBILE',
          expiresAt: new Date(Date.now() + 60_000),
          revokedAt: null,
          user: {
            id: 'u-1',
            fullName: 'Test',
            email: 'test@example.com',
            createdAt: new Date(),
          },
        }),
      },
      $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          session: {
            create: async () => ({ id: 's-new' }),
            update: async ({
              where,
              data,
            }: {
              where: { id: string };
              data: { replacedBySessionId: string };
            }) => {
              revokedSessionId = where.id;
              replacedBy = data.replacedBySessionId;
              return {};
            },
          },
        }),
    } as unknown as PrismaService;

    const service = new AuthService(prismaMock, createTokenServiceMock());
    const rotated = await service.refresh('raw-old-token');

    assert.equal(revokedSessionId, 's-old');
    assert.equal(replacedBy, 's-new');
    assert.ok(rotated.response.refreshToken);
  });

  it('revokes entire token family when a revoked refresh token is reused', async () => {
    let revokedFamilyId = '';
    const prismaMock = {
      session: {
        findUnique: async () => ({
          id: 's-revoked',
          userId: 'u-1',
          familyId: 'fam-compromised',
          clientType: 'MOBILE',
          expiresAt: new Date(Date.now() + 60_000),
          revokedAt: new Date(Date.now() - 5_000),
          user: {
            id: 'u-1',
            fullName: 'Test',
            email: 'test@example.com',
            createdAt: new Date(),
          },
        }),
        updateMany: async ({
          where,
        }: {
          where: { familyId: string; revokedAt: null };
        }) => {
          revokedFamilyId = where.familyId;
          return { count: 2 };
        },
      },
    } as unknown as PrismaService;

    const service = new AuthService(prismaMock, createTokenServiceMock());
    await assert.rejects(
      async () => service.refresh('reused-token'),
      UnauthorizedException,
    );
    assert.equal(revokedFamilyId, 'fam-compromised');
  });
});

import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ValidatedEnv } from '../config/env.validation';
import { JwtPayload } from './auth.constants';

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
  ) {}

  get accessTokenExpiresIn(): string {
    return this.configService.get('JWT_EXPIRES_IN', { infer: true });
  }

  get refreshTokenExpiresAt(): Date {
    const days = this.configService.get('REFRESH_TOKEN_TTL_DAYS', {
      infer: true,
    });
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  signAccessToken(payload: JwtPayload): string {
    const options: JwtSignOptions = {
      expiresIn: this.accessTokenExpiresIn as JwtSignOptions['expiresIn'],
    };
    return this.jwtService.sign(payload, options);
  }

  generateRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  /**
   * Computes a deterministic SHA-256 hex digest of an opaque high-entropy refresh
   * token so raw refresh tokens are never persisted in PostgreSQL while allowing
   * O(1) indexed lookup.
   */
  hashRefreshToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }
}

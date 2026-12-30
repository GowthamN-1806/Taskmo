import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ClientType as PrismaClientType } from '@prisma/client';
import { AuthResponse, ClientType, UserSummary } from '@taskflow/shared';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { BCRYPT_SALT_ROUNDS } from './auth.constants';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenService } from './token.service';

export interface AuthSessionResult {
  response: AuthResponse;
  refreshToken: string;
  clientType: ClientType;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
  ) {}

  private toUserSummary(user: {
    id: string;
    fullName: string;
    email: string;
    createdAt: Date;
  }): UserSummary {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private toPrismaClientType(clientType: ClientType): PrismaClientType {
    return clientType === ClientType.MOBILE
      ? PrismaClientType.MOBILE
      : PrismaClientType.WEB;
  }

  private fromPrismaClientType(clientType: PrismaClientType): ClientType {
    return clientType === PrismaClientType.MOBILE
      ? ClientType.MOBILE
      : ClientType.WEB;
  }

  private async issueSession(
    user: { id: string; fullName: string; email: string; createdAt: Date },
    clientType: ClientType,
    familyId: string = randomUUID(),
  ): Promise<{ sessionId: string; result: AuthSessionResult }> {
    const rawRefreshToken = this.tokenService.generateRefreshToken();
    const refreshTokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const expiresAt = this.tokenService.refreshTokenExpiresAt;

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        familyId,
        refreshTokenHash,
        clientType: this.toPrismaClientType(clientType),
        expiresAt,
      },
      select: { id: true },
    });

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      sid: session.id,
    });

    const response: AuthResponse = {
      accessToken,
      expiresIn: this.tokenService.accessTokenExpiresIn,
      user: this.toUserSummary(user),
      ...(clientType === ClientType.MOBILE
        ? { refreshToken: rawRefreshToken }
        : {}),
    };

    return {
      sessionId: session.id,
      result: {
        response,
        refreshToken: rawRefreshToken,
        clientType,
      },
    };
  }

  async register(
    dto: RegisterDto,
    clientType: ClientType = ClientType.WEB,
  ): Promise<AuthSessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedName = dto.fullName.trim();

    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        fullName: normalizedName,
        email: normalizedEmail,
        passwordHash,
      },
      select: { id: true, fullName: true, email: true, createdAt: true },
    });

    this.logger.log(`User registered (id=${user.id})`);
    const { result } = await this.issueSession(user, clientType);
    return result;
  }

  async login(dto: LoginDto): Promise<AuthSessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const clientType = dto.clientType ?? ClientType.WEB;

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        fullName: true,
        email: true,
        passwordHash: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    this.logger.log(`User logged in (id=${user.id}, client=${clientType})`);
    const { result } = await this.issueSession(user, clientType);
    return result;
  }

  /**
   * Rotates a valid refresh token and revokes the previous session row.
   * If an already-revoked token is replayed, revokes every active session in
   * the same token family (reuse detection).
   */
  async refresh(rawRefreshToken: string): Promise<AuthSessionResult> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken.trim());

    const existing = await this.prisma.session.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, createdAt: true },
        },
      },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: revoked token presented again -> revoke whole family.
    if (existing.revokedAt !== null) {
      await this.prisma.session.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.logger.warn(
        `Refresh token reuse detected (userId=${existing.userId}, familyId=${existing.familyId})`,
      );
      throw new UnauthorizedException(
        'Session revoked due to security check. Please log in again.',
      );
    }

    if (existing.expiresAt.getTime() <= Date.now()) {
      await this.prisma.session.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token has expired');
    }

    const clientType = this.fromPrismaClientType(existing.clientType);
    const { sessionId: newSessionId, result } = await this.prisma.$transaction(
      async (tx) => {
        const nextRaw = this.tokenService.generateRefreshToken();
        const nextHash = this.tokenService.hashRefreshToken(nextRaw);
        const created = await tx.session.create({
          data: {
            userId: existing.user.id,
            familyId: existing.familyId,
            refreshTokenHash: nextHash,
            clientType: existing.clientType,
            expiresAt: this.tokenService.refreshTokenExpiresAt,
          },
          select: { id: true },
        });

        await tx.session.update({
          where: { id: existing.id },
          data: {
            revokedAt: new Date(),
            replacedBySessionId: created.id,
          },
        });

        const accessToken = this.tokenService.signAccessToken({
          sub: existing.user.id,
          email: existing.user.email,
          sid: created.id,
        });

        const response: AuthResponse = {
          accessToken,
          expiresIn: this.tokenService.accessTokenExpiresIn,
          user: this.toUserSummary(existing.user),
          ...(clientType === ClientType.MOBILE ? { refreshToken: nextRaw } : {}),
        };

        return {
          sessionId: created.id,
          result: {
            response,
            refreshToken: nextRaw,
            clientType,
          },
        };
      },
    );

    this.logger.log(
      `Refresh token rotated (userId=${existing.user.id}, newSessionId=${newSessionId})`,
    );
    return result;
  }

  async logout(rawRefreshToken?: string, sessionId?: string): Promise<void> {
    const now = new Date();

    if (rawRefreshToken && rawRefreshToken.trim().length > 0) {
      const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken.trim());
      await this.prisma.session.updateMany({
        where: { refreshTokenHash: tokenHash, revokedAt: null },
        data: { revokedAt: now },
      });
    }

    if (sessionId) {
      await this.prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
    }
  }

  async getMe(userId: string): Promise<UserSummary> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true, createdAt: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return this.toUserSummary(user);
  }
}

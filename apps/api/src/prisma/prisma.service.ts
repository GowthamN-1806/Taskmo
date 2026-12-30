import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { getPrismaErrorCode } from './prisma-error.util';

/**
 * Single shared Prisma Client instance managed by NestJS lifecycle hooks.
 * Connects using DATABASE_URL (Supabase transaction pooler with ?pgbouncer=true).
 * Never logs credentials or full connection strings.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: ['warn', 'error'],
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL via Prisma');
    } catch (error) {
      const code = getPrismaErrorCode(error) ?? 'UNKNOWN';
      this.logger.error(
        `Failed to connect to PostgreSQL during startup (code=${code})`,
      );
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Disconnected from PostgreSQL');
  }

  /**
   * Lightweight connectivity check used by GET /api/health.
   * Returns boolean only — internal database details are never exposed.
   */
  async isDatabaseConnected(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      const code = getPrismaErrorCode(error) ?? 'UNKNOWN';
      this.logger.warn(`Database health check failed (code=${code})`);
      return false;
    }
  }
}

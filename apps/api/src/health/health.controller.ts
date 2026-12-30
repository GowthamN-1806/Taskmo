import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { Response } from 'express';
import { ApiResponse, createApiResponse } from '../common/utils/api-response';
import { PrismaService } from '../prisma/prisma.service';

interface HealthStatusData {
  status: 'ok' | 'degraded';
  database: 'connected' | 'disconnected';
  service: string;
  uptimeSeconds: number;
  timestamp: string;
}

interface DegradedHealthResponse {
  success: false;
  message: string;
  data: HealthStatusData;
}

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Public health endpoint distinguishing API liveness from database status.
   * Returns 200 when both API and PostgreSQL are healthy, or 503 when the
   * database is unreachable without exposing internal database errors.
   */
  @Get()
  async getHealth(
    @Res({ passthrough: true }) response: Response,
  ): Promise<ApiResponse<HealthStatusData> | DegradedHealthResponse> {
    const dbConnected = await this.prisma.isDatabaseConnected();
    const baseData: HealthStatusData = {
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      service: 'taskflow-api',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };

    if (!dbConnected) {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
      return {
        success: false,
        message: 'Database connection unavailable',
        data: baseData,
      };
    }

    response.status(HttpStatus.OK);
    return createApiResponse('TaskFlow API is healthy', baseData);
  }
}

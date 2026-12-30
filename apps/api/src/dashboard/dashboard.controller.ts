import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse as SwaggerResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DashboardSummary } from '@taskflow/shared';
import { AuthenticatedUser } from '../auth/auth.constants';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse, createApiResponse } from '../common/utils/api-response';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({
    summary: 'Get authenticated user dashboard summary statistics',
  })
  @SwaggerResponse({ status: 200, description: 'Dashboard summary retrieved' })
  @SwaggerResponse({ status: 401, description: 'Unauthorized' })
  async getSummary(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiResponse<DashboardSummary>> {
    const summary = await this.dashboardService.getSummary(user.userId);
    return createApiResponse('Dashboard summary retrieved', summary);
  }
}

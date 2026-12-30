import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse as SwaggerResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserSummary } from '@taskflow/shared';
import { AuthenticatedUser } from '../auth/auth.constants';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiResponse, createApiResponse } from '../common/utils/api-response';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  @SwaggerResponse({ status: 200, description: 'User profile retrieved' })
  async getMe(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiResponse<UserSummary>> {
    const profile = await this.usersService.getProfile(user.userId);
    return createApiResponse('User profile retrieved', profile);
  }

  @Put('me')
  @ApiOperation({ summary: 'Update safe fields of the authenticated user profile' })
  @SwaggerResponse({ status: 200, description: 'User profile updated' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ApiResponse<UserSummary>> {
    const profile = await this.usersService.updateProfile(user.userId, dto);
    return createApiResponse('User profile updated', profile);
  }
}

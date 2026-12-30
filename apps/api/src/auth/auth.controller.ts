import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse as SwaggerResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthResponse, ClientType, UserSummary } from '@taskflow/shared';
import { CookieOptions, Request, Response } from 'express';
import { ApiResponse, createApiResponse } from '../common/utils/api-response';
import {
  NodeEnv,
  parseCorsOrigins,
  ValidatedEnv,
} from '../config/env.validation';
import {
  AuthenticatedUser,
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
} from './auth.constants';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
  ) {}

  private buildRefreshCookieOptions(): CookieOptions {
    const nodeEnv = this.configService.get('NODE_ENV', { infer: true });
    const ttlDays = this.configService.get('REFRESH_TOKEN_TTL_DAYS', {
      infer: true,
    });
    const sameSite = this.configService.get('COOKIE_SAMESITE', { infer: true });
    const domain = this.configService.get('COOKIE_DOMAIN', { infer: true });

    return {
      httpOnly: true,
      secure: nodeEnv === NodeEnv.Production,
      sameSite,
      path: REFRESH_COOKIE_PATH,
      maxAge: ttlDays * 24 * 60 * 60 * 1000,
      ...(domain ? { domain } : {}),
    };
  }

  private setRefreshCookie(response: Response, refreshToken: string): void {
    response.cookie(
      REFRESH_COOKIE_NAME,
      refreshToken,
      this.buildRefreshCookieOptions(),
    );
  }

  private clearRefreshCookie(response: Response): void {
    const { maxAge: _maxAge, ...clearOptions } =
      this.buildRefreshCookieOptions();
    response.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
  }

  /**
   * CSRF defense for cookie-based refresh/logout endpoints:
   * when an Origin header is present, verify it belongs to CORS_ORIGIN.
   */
  private assertTrustedOriginIfCookie(request: Request): void {
    const origin = request.headers.origin;
    if (!origin) {
      return;
    }
    const allowed = parseCorsOrigins(
      this.configService.get('CORS_ORIGIN', { infer: true }),
    );
    if (!allowed.includes(origin)) {
      throw new ForbiddenException('Untrusted request origin');
    }
  }

  @Post('register')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({ summary: 'Register a new user account' })
  @SwaggerResponse({ status: 201, description: 'Account created successfully' })
  @SwaggerResponse({ status: 409, description: 'Email already registered' })
  @SwaggerResponse({ status: 429, description: 'Rate limit exceeded' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ApiResponse<AuthResponse>> {
    const clientType = dto.clientType ?? ClientType.WEB;
    const session = await this.authService.register(dto, clientType);
    if (session.clientType === ClientType.WEB) {
      this.setRefreshCookie(response, session.refreshToken);
    }
    return createApiResponse('Account registered successfully', session.response);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({
    summary: 'Log in with email and password (web cookie or mobile token)',
  })
  @SwaggerResponse({ status: 200, description: 'Login successful' })
  @SwaggerResponse({ status: 401, description: 'Invalid credentials' })
  @SwaggerResponse({ status: 429, description: 'Rate limit exceeded' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ApiResponse<AuthResponse>> {
    const session = await this.authService.login(dto);
    if (session.clientType === ClientType.WEB) {
      this.setRefreshCookie(response, session.refreshToken);
    }
    return createApiResponse('Login successful', session.response);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({
    summary: 'Rotate refresh token and issue a new JWT access token',
    description:
      'Web clients authenticate via the Secure HttpOnly cookie (CSRF origin-checked). Mobile clients pass refreshToken in the JSON body.',
  })
  @SwaggerResponse({ status: 200, description: 'Token refreshed successfully' })
  @SwaggerResponse({ status: 401, description: 'Invalid, expired, or reused token' })
  @SwaggerResponse({ status: 429, description: 'Rate limit exceeded' })
  async refresh(
    @Req() request: Request,
    @Body() dto: RefreshDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ApiResponse<AuthResponse>> {
    const cookieToken = request.cookies?.[REFRESH_COOKIE_NAME] as
      | string
      | undefined;
    const usingCookie = !dto?.refreshToken && Boolean(cookieToken);

    if (usingCookie) {
      this.assertTrustedOriginIfCookie(request);
    }

    const tokenToUse = dto?.refreshToken ?? cookieToken;
    if (!tokenToUse) {
      throw new UnauthorizedException('Refresh token is required');
    }

    try {
      const session = await this.authService.refresh(tokenToUse);
      if (session.clientType === ClientType.WEB) {
        this.setRefreshCookie(response, session.refreshToken);
      }
      return createApiResponse('Token refreshed successfully', session.response);
    } catch (error) {
      if (usingCookie) {
        this.clearRefreshCookie(response);
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: 'Revoke current session and clear web refresh cookie' })
  @SwaggerResponse({ status: 200, description: 'Logged out successfully' })
  async logout(
    @Req() request: Request,
    @Body() dto: LogoutDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ApiResponse<{ loggedOut: true }>> {
    const cookieToken = request.cookies?.[REFRESH_COOKIE_NAME] as
      | string
      | undefined;
    if (!dto?.refreshToken && cookieToken) {
      this.assertTrustedOriginIfCookie(request);
    }

    await this.authService.logout(dto?.refreshToken ?? cookieToken);
    this.clearRefreshCookie(response);
    return createApiResponse('Logged out successfully', { loggedOut: true });
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the currently authenticated user profile' })
  @SwaggerResponse({ status: 200, description: 'Authenticated user profile' })
  @SwaggerResponse({ status: 401, description: 'Unauthorized' })
  async me(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiResponse<UserSummary>> {
    const profile = await this.authService.getMe(user.userId);
    return createApiResponse('User profile retrieved', profile);
  }
}

import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { REFRESH_COOKIE_NAME } from './auth/auth.constants';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { parseCorsOrigins, ValidatedEnv } from './config/env.validation';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  const configService = app.get<ConfigService<ValidatedEnv, true>>(ConfigService);
  const port = configService.get('PORT', { infer: true });
  const nodeEnv = configService.get('NODE_ENV', { infer: true });
  const corsOrigins = parseCorsOrigins(
    configService.get('CORS_ORIGIN', { infer: true }),
  );

  // Security headers & cookie parsing
  app.use(helmet());
  app.use(cookieParser());

  // Global API prefix
  app.setGlobalPrefix('api');

  // Strict CORS configuration (no wildcard allowed in production)
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Strict global input validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Centralized safe exception formatting
  app.useGlobalFilters(new AllExceptionsFilter());

  // Swagger / OpenAPI documentation at GET /api/docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('TaskFlow API')
    .setDescription(
      'Shared NestJS REST API for TaskFlow Web (Next.js) and Mobile (Expo Android) clients. ' +
        'Web clients receive refresh tokens via Secure HttpOnly cookies (CSRF origin-checked); ' +
        'mobile clients receive refresh tokens in the response body for storage in Expo SecureStore.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addCookieAuth(REFRESH_COOKIE_NAME)
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // Graceful shutdown hooks (SIGTERM / SIGINT)
  app.enableShutdownHooks();

  await app.listen(port);
  logger.log(
    `TaskFlow API listening on http://localhost:${port}/api (docs: /api/docs, env=${nodeEnv})`,
  );
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('Bootstrap');
  const message =
    error instanceof Error ? error.message : 'Unknown startup error';
  logger.error(`Failed to start TaskFlow API: ${message}`);
  process.exit(1);
});

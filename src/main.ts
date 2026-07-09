import { NestFactory, Reflector } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const compression = require('compression') as () => ReturnType<typeof import('compression')>;
import { AppModule } from './app.module';

const API_PREFIX = 'api';
const SWAGGER_PATH = 'api/docs';
const APP_VERSION = '1';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    // Disable built-in logger — Pino takes over
    bufferLogs: true,
  });

  // ── Logging ───────────────────────────────────────────────────────────────
  app.useLogger(app.get(Logger));

  // ── Security middleware ───────────────────────────────────────────────────
  app.use(helmet());
  app.use(compression());

  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? '*',
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  // ── Global prefix + versioning ────────────────────────────────────────────
  app.setGlobalPrefix(API_PREFIX);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: APP_VERSION });

  // ── Global validation pipe ────────────────────────────────────────────────
  // whitelist: strips unknown properties — prevents property injection attacks
  // forbidNonWhitelisted: throws on unknown properties (strict mode)
  // transform: auto-transforms payloads to DTO class instances
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: false, // explicit @Type() decorators only
      },
    }),
  );

  // ── Swagger ───────────────────────────────────────────────────────────────
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Booking Platform API')
      .setDescription(
        'EN2H Backend Engineering Internship Assessment — ' +
          'A production-quality REST API for managing services and bookings.',
      )
      .setVersion('1.0')
      .addTag('Authentication', 'Register, login, token refresh, and logout')
      .addTag('Services', 'Manage bookable services')
      .addTag('Bookings', 'Create and manage customer bookings')
      .addBearerAuth({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter the JWT access token obtained from /auth/login',
      })
      .addServer(`http://localhost:${process.env.PORT ?? 3000}`, 'Local Development')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup(SWAGGER_PATH, app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        tagsSorter: 'alpha',
        operationsSorter: 'method',
      },
    });
  }

  // ── Health endpoint ───────────────────────────────────────────────────────
  // Simple liveness probe used by Docker HEALTHCHECK
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/health', (_req: unknown, res: { json: (body: object) => void }) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // ── Start ─────────────────────────────────────────────────────────────────
  const port = parseInt(process.env.PORT ?? '3000', 10);
  await app.listen(port);

  const logger = app.get(Logger);
  logger.log(`🚀 Application is running on: http://localhost:${port}/${API_PREFIX}/v1`);
  logger.log(`📚 Swagger docs: http://localhost:${port}/${SWAGGER_PATH}`);
}

bootstrap().catch((err: Error) => {
  console.error('Failed to start application:', err);
  process.exit(1);
});

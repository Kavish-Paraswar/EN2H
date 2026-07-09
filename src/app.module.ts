import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';

import { appConfig } from './config/app.config';
import { jwtConfig } from './config/jwt.config';
import { validationSchema } from './config/env.validation';

import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ServicesModule } from './modules/services/services.module';
import { BookingsModule } from './modules/bookings/bookings.module';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

@Module({
  imports: [
    // ── Configuration ────────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, jwtConfig],
      validationSchema,
      validationOptions: {
        // Must be true — NestJS passes the full process.env to Joi,
        // which includes all system/npm/OS variables we don't own.
        // Joi should only validate keys it knows about, not reject everything else.
        allowUnknown: true,
        abortEarly: false,
      },
    }),

    // ── Rate Limiting ────────────────────────────────────────────────────────
    ThrottlerModule.forRootAsync({
      inject: [],
      useFactory: () => [
        {
          ttl: parseInt(process.env.THROTTLE_TTL ?? '60000', 10),
          limit: parseInt(process.env.THROTTLE_LIMIT ?? '60', 10),
        },
      ],
    }),

    // ── Logging ──────────────────────────────────────────────────────────────
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { colorize: true } }
            : undefined,
        redact: ['req.headers.authorization'], // never log auth tokens
      },
    }),

    // ── Data Layer ───────────────────────────────────────────────────────────
    PrismaModule,

    // ── Feature Modules ──────────────────────────────────────────────────────
    AuthModule,
    UsersModule,
    ServicesModule,
    BookingsModule,
  ],

  providers: [
    // Global guard — JWT required on all routes unless @Public()
    { provide: APP_GUARD, useClass: JwtAuthGuard },

    // Global rate limiting guard
    { provide: APP_GUARD, useClass: ThrottlerGuard },

    // Global exception filter — consistent error responses
    { provide: APP_FILTER, useClass: HttpExceptionFilter },

    // Global interceptor — wraps all responses in standard envelope
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
  ],
})
export class AppModule {}

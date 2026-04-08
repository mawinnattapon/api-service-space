import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';

// Core
import { envValidationSchema } from './core/config/env.validation';
import { DatabaseModule } from './core/database/database.module';
import { GlobalExceptionFilter } from './core/filters/http-exception.filter';
import { JwtAuthGuard } from './core/guards/jwt-auth.guard';
import { RolesGuard } from './core/guards/roles.guard';
import { TransformInterceptor } from './core/interceptors/transform.interceptor';
import { CorrelationIdMiddleware } from './core/middleware/correlation-id.middleware';

// Logging (global)
import { LoggingModule } from './logging/logging.module';
import { LoggingInterceptor } from './logging/logging.interceptor';

// Feature modules
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';

// Providers
import { MailModule } from './providers/mail/mail.module';
import { StorageModule } from './providers/storage/storage.module';

@Module({
  imports: [
    // ── Config (global) ──────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      validationOptions: { allowUnknown: false, abortEarly: false },
    }),

    // ── Rate Limiting ────────────────────────────────────────────────────────
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.THROTTLE_TTL ?? '60000', 10),
        limit: parseInt(process.env.THROTTLE_LIMIT ?? '10', 10),
      },
    ]),

    // ── Infrastructure ───────────────────────────────────────────────────────
    LoggingModule,
    DatabaseModule,

    // ── Features ─────────────────────────────────────────────────────────────
    AuthModule,
    UsersModule,

    // ── Third-party providers ─────────────────────────────────────────────────
    MailModule,
    StorageModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,

    // Global exception filter (runs before interceptors on errors)
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },

    // Global guards – order matters: throttle → auth → roles
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },

    // Global interceptors – order matters: logging → transform
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Attach / forward x-correlation-id on every request
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}


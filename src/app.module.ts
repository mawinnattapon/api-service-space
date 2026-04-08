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
import { RequestContextMiddleware } from './core/context/request-context.middleware';
import { RequestContextInterceptor } from './core/context/request-context.interceptor';

// Logging (global)
import { LoggingModule } from './logging/logging.module';
import { LoggingInterceptor } from './logging/logging.interceptor';

// Feature & provider barrels
import { FeaturesModule } from './modules/features.module';
import { ProvidersModule } from './providers/providers.module';

@Module({
  imports: [
    // ── Config (global) ──────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      validationOptions: { allowUnknown: true, abortEarly: false },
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

    // ── Business features ────────────────────────────────────────────────────
    FeaturesModule,

    // ── Third-party providers ─────────────────────────────────────────────────
    ProvidersModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,

    // Global exception filter
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },

    // Global guards – order: throttle → auth → roles
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },

    // Global interceptors – order: context → logging → transform
    { provide: APP_INTERCEPTOR, useClass: RequestContextInterceptor },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // CorrelationId ก่อน → RequestContext ทีหลัง (ต้องมี correlationId ก่อน)
    consumer.apply(CorrelationIdMiddleware, RequestContextMiddleware).forRoutes('*');
  }
}

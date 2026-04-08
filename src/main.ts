import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import * as path from 'path';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  // ── Winston as the application-wide logger ────────────────────────────────
  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER));

  // ── Static files: serve the uploads directory ─────────────────────────────
  const uploadsRoot = path.resolve(process.env.STORAGE_LOCAL_PATH ?? 'uploads');
  const uploadsUrl = process.env.STORAGE_PUBLIC_URL ?? '/uploads';
  app.useStaticAssets(uploadsRoot, { prefix: uploadsUrl });

  // ── Security ──────────────────────────────────────────────────────────────
  app.use(helmet());

  const isProd = ['production', 'staging'].includes(process.env.NODE_ENV ?? '');
  app.enableCors({
    origin: isProd
      ? (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean)
      : '*',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-correlation-id'],
  });

  // ── Routing ───────────────────────────────────────────────────────────────
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI });

  // ── Global Validation ─────────────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,        // strip unknown props
      forbidNonWhitelisted: true,
      transform: true,        // auto-cast DTOs
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // ── Swagger ───────────────────────────────────────────────────────────────
  const swaggerConfig = new DocumentBuilder()
    .setTitle('NestJS API Starter Kit')
    .setDescription(
      'RESTful API Starter Kit — NestJS · TypeORM · PostgreSQL · JWT · Swagger',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/v1/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
}

bootstrap();


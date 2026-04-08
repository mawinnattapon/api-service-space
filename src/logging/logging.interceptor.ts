import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Inject,
  Logger,
} from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger as WinstonLogger } from 'winston';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import { CORRELATION_ID_HEADER } from '../common/constants/app.constants';
import { maskSensitiveFields } from '../common/utils/mask-sensitive.util';
import { RequestContext } from '../core/context/request-context';

/**
 * Structured HTTP Logging Interceptor
 *
 * Emits two structured log events per request (request + response) with fields
 * aligned to Elastic Common Schema (ECS) so they are directly queryable in
 * Elasticsearch / Kibana without extra parsing.
 *
 * Key ECS fields:
 * - trace.id          → correlation ID (x-correlation-id)
 * - http.request.*    → method, url, body size, user-agent, referrer
 * - http.response.*   → status code, duration
 * - url.*             → path, query
 * - user.id           → authenticated user
 * - event.category    → "web"
 * - event.duration    → nanoseconds (ECS standard)
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  constructor(
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly winston: WinstonLogger,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const { method, originalUrl, body, headers, ip, query } = req;

    const correlationId = (headers[CORRELATION_ID_HEADER] as string) ?? 'unknown';
    const userAgent = headers['user-agent'] ?? '';
    const referer = headers['referer'] ?? headers['referrer'] ?? '';
    const contentLength = headers['content-length'] ? parseInt(headers['content-length'], 10) : 0;
    const userId = RequestContext.getUserId();
    const start = process.hrtime.bigint();

    // Mask sensitive fields from body before logging
    const safeBody =
      body && typeof body === 'object'
        ? maskSensitiveFields(body as Record<string, unknown>)
        : undefined;

    // ── Request log ──────────────────────────────────────────────────────────
    this.winston.info('HTTP Request', {
      event: { category: 'web', type: 'access', action: 'request' },
      trace: { id: correlationId },
      http: {
        request: {
          method,
          body: { content: safeBody, bytes: contentLength },
        },
        version: req.httpVersion,
      },
      url: {
        path: req.path,
        query: Object.keys(query).length ? JSON.stringify(query) : undefined,
        full: originalUrl,
      },
      user_agent: { original: userAgent },
      client: { ip },
      ...(userId && { user: { id: userId } }),
      ...(referer && { http: { request: { referrer: referer, method } } }),
    });

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse<Response>();
          const durationNs = Number(process.hrtime.bigint() - start);
          const durationMs = Math.round(durationNs / 1_000_000);

          // ── Response log ─────────────────────────────────────────────────
          this.winston.info('HTTP Response', {
            event: {
              category: 'web',
              type: 'access',
              action: 'response',
              duration: durationNs, // ECS uses nanoseconds
            },
            trace: { id: correlationId },
            http: {
              request: { method },
              response: { status_code: res.statusCode, bytes: res.getHeader('content-length') },
            },
            url: { path: req.path, full: originalUrl },
            ...(userId && { user: { id: userId } }),
            // Custom fields for quick dashboard queries
            duration_ms: durationMs,
          });

          // Dev-friendly console log (also written to Winston for pretty print)
          this.logger.log(
            `[${correlationId}] ${method} ${originalUrl} → ${res.statusCode} (${durationMs}ms)`,
          );
        },
        error: (err: Error) => {
          const durationNs = Number(process.hrtime.bigint() - start);
          const durationMs = Math.round(durationNs / 1_000_000);

          // ── Error log ────────────────────────────────────────────────────
          this.winston.error('HTTP Error', {
            event: {
              category: 'web',
              type: 'error',
              action: 'response',
              duration: durationNs,
            },
            trace: { id: correlationId },
            http: { request: { method } },
            url: { path: req.path, full: originalUrl },
            error: {
              message: err.message,
              stack_trace: err.stack,
              type: err.constructor?.name,
            },
            ...(userId && { user: { id: userId } }),
            duration_ms: durationMs,
          });
        },
      }),
    );
  }
}

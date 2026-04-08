import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Inject,
  LoggerService,
} from '@nestjs/common';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import { CORRELATION_ID_HEADER } from '../common/constants/app.constants';
import { maskSensitiveFields } from '../common/utils/mask-sensitive.util';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const { method, url, body, headers } = req;
    const correlationId = (headers[CORRELATION_ID_HEADER] as string) ?? 'unknown';
    const start = Date.now();

    const safeBody =
      body && typeof body === 'object'
        ? maskSensitiveFields(body as Record<string, unknown>)
        : body;

    this.logger.log(
      `[${correlationId}] --> ${method} ${url}  body=${JSON.stringify(safeBody)}`,
      LoggingInterceptor.name,
    );

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse<Response>();
          const duration = Date.now() - start;
          this.logger.log(
            `[${correlationId}] <-- ${method} ${url}  status=${res.statusCode}  ${duration}ms`,
            LoggingInterceptor.name,
          );
        },
        error: (err: Error) => {
          const duration = Date.now() - start;
          this.logger.error(
            `[${correlationId}] <-- ${method} ${url}  ERROR="${err.message}"  ${duration}ms`,
            err.stack,
            LoggingInterceptor.name,
          );
        },
      }),
    );
  }
}

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request, Response } from 'express';
import { CORRELATION_ID_HEADER } from '../../common/constants/app.constants';
import { SKIP_TRANSFORM_KEY } from '../../common/decorators/skip-transform.decorator';

@Injectable()
export class TransformInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_TRANSFORM_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skip) return next.handle();

    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const correlationId =
      (req.headers[CORRELATION_ID_HEADER] as string) ?? 'unknown';

    return next.handle().pipe(
      map((data: unknown) => {
        const statusCode = res.statusCode;

        // Support pagination envelope: { data: T[], meta: PaginationMeta }
        if (
          data &&
          typeof data === 'object' &&
          'data' in data &&
          'meta' in data
        ) {
          const envelope = data as { data: unknown; meta: unknown; message?: string };
          return {
            success: true,
            statusCode,
            message: envelope.message ?? 'Success',
            data: envelope.data,
            meta: envelope.meta,
            correlationId,
          };
        }

        // Support explicit message wrapping: { message: string, data: T }
        if (
          data &&
          typeof data === 'object' &&
          'data' in data &&
          'message' in data
        ) {
          const envelope = data as { data: unknown; message: string };
          return {
            success: true,
            statusCode,
            message: envelope.message,
            data: envelope.data,
            correlationId,
          };
        }

        return {
          success: true,
          statusCode,
          message: 'Success',
          data,
          correlationId,
        };
      }),
    );
  }
}

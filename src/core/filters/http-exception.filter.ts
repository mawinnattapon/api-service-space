import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger as WinstonLogger } from 'winston';
import { CORRELATION_ID_HEADER } from '../../common/constants/app.constants';
import { RequestContext } from '../context/request-context';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: WinstonLogger,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const correlationId =
      (request.headers[CORRELATION_ID_HEADER] as string) ?? 'unknown';
    const userId = RequestContext.getUserId();
    const isHttpException = exception instanceof HttpException;
    const statusCode = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error';
    let error = 'Internal Server Error';
    let details: unknown = undefined;

    if (isHttpException) {
      const exceptionResponse = exception.getResponse();
      error = exception.message;

      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const res = exceptionResponse as Record<string, unknown>;
        if (Array.isArray(res['message'])) {
          message = 'Validation failed';
          details = res['message'];
        } else {
          message = (res['message'] as string) ?? exception.message;
        }
        error = (res['error'] as string) ?? error;
      } else {
        message = exceptionResponse as string;
      }
    }

    // ── Structured ECS-compatible error log ──────────────────────────────────
    const logPayload = {
      event: { category: 'web', type: 'error', action: 'exception' },
      trace: { id: correlationId },
      http: {
        request: { method: request.method },
        response: { status_code: statusCode },
      },
      url: { path: request.path, full: request.originalUrl },
      error: {
        message,
        type: exception instanceof Error ? exception.constructor.name : 'UnknownError',
        stack_trace: exception instanceof Error ? exception.stack : undefined,
      },
      ...(userId && { user: { id: userId } }),
      ...(details && { error_details: details }),
    };

    if (statusCode >= 500) {
      this.logger.error('Unhandled Exception', logPayload);
    } else {
      this.logger.warn('HTTP Exception', logPayload);
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      message,
      error,
      details,
      path: request.url,
      timestamp: new Date().toISOString(),
      correlationId,
    });
  }
}

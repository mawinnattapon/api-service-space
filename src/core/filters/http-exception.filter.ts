import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Inject,
  LoggerService,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { CORRELATION_ID_HEADER } from '../../common/constants/app.constants';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const correlationId =
      (request.headers[CORRELATION_ID_HEADER] as string) ?? 'unknown';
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
        // class-validator produces an array in message for validation errors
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

    if (statusCode >= 500) {
      this.logger.error(
        `[${correlationId}] ${statusCode} ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
        GlobalExceptionFilter.name,
      );
    } else {
      this.logger.warn(
        `[${correlationId}] ${statusCode} ${request.method} ${request.url} – ${message}`,
        GlobalExceptionFilter.name,
      );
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

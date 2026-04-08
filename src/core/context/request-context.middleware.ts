import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { RequestContext } from './request-context';
import { CORRELATION_ID_HEADER } from '../../common/constants/app.constants';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    const user = req.user as { id?: string } | undefined;
    const correlationId = (req.headers[CORRELATION_ID_HEADER] as string) ?? null;

    RequestContext.run(
      {
        userId: user?.id ?? null,
        correlationId,
      },
      next,
    );
  }
}

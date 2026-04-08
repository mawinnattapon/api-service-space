import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { RequestContext } from './request-context';
import { CORRELATION_ID_HEADER } from '../../common/constants/app.constants';

/**
 * Interceptor ที่ทำงานหลัง Guard → อัปเดต RequestContext ด้วย userId จาก req.user
 * เพราะ middleware ทำงานก่อน Guard (JWT ยัง decode ไม่เสร็จ)
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest<Request>();
    const user = req.user as { id?: string } | undefined;
    const store = RequestContext.get();

    if (store && user?.id) {
      store.userId = user.id;
    }

    return next.handle();
  }
}

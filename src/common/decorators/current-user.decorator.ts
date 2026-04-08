import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/**
 * Extracts the authenticated user from the request, or a specific property.
 *
 * @example
 * findOne(@CurrentUser() user: JwtPayload) { ... }
 * findOne(@CurrentUser('id') userId: string) { ... }
 */
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const user = request['user'] as Record<string, unknown>;
    return data ? user?.[data] : user;
  },
);

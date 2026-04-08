import { SetMetadata } from '@nestjs/common';

export const SKIP_TRANSFORM_KEY = 'skipTransform';
/**
 * Skip the global TransformInterceptor for a route or controller.
 * Use on file-download endpoints, health checks, or SSE streams.
 */
export const SkipTransform = () => SetMetadata(SKIP_TRANSFORM_KEY, true);

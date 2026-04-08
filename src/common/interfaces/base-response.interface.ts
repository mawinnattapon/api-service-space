import { PaginationMeta } from '../dto/pagination-meta.dto';

export interface BaseResponse<T = unknown> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
  correlationId: string;
}

export interface ErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  error: string;
  details?: unknown;
  path: string;
  timestamp: string;
  correlationId: string;
}

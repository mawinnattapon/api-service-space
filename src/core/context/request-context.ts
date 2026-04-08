import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContextData {
  /** User ID ของคนที่ทำ request (null = anonymous / public route) */
  userId: string | null;
  /** Correlation ID ของ request */
  correlationId: string | null;
}

/**
 * Singleton AsyncLocalStorage instance สำหรับเก็บ context ตลอด lifetime ของ request
 * ใช้ได้ทุกที่ (service, subscriber, guard ฯลฯ) โดยไม่ต้อง inject
 */
export class RequestContext {
  private static readonly storage = new AsyncLocalStorage<RequestContextData>();

  static run(data: RequestContextData, fn: () => void): void {
    this.storage.run(data, fn);
  }

  static get(): RequestContextData | undefined {
    return this.storage.getStore();
  }

  static getUserId(): string | null {
    return this.get()?.userId ?? null;
  }

  static getCorrelationId(): string | null {
    return this.get()?.correlationId ?? null;
  }
}

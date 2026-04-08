export const CORRELATION_ID_HEADER = 'x-correlation-id';

export const SENSITIVE_FIELDS: ReadonlyArray<string> = [
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'apiKey',
  'authorization',
];

import { SENSITIVE_FIELDS } from '../constants/app.constants';

export function maskSensitiveFields(
  obj: Record<string, unknown>,
): Record<string, unknown> {
  if (!obj || typeof obj !== 'object') return obj;

  return Object.entries(obj).reduce<Record<string, unknown>>((acc, [key, value]) => {
    if (SENSITIVE_FIELDS.includes(key)) {
      acc[key] = '***';
    } else if (Array.isArray(value)) {
      acc[key] = value.map((item) =>
        typeof item === 'object' && item !== null
          ? maskSensitiveFields(item as Record<string, unknown>)
          : item,
      );
    } else if (typeof value === 'object' && value !== null) {
      acc[key] = maskSensitiveFields(value as Record<string, unknown>);
    } else {
      acc[key] = value;
    }
    return acc;
  }, {});
}

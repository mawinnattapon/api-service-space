import * as winston from 'winston';
import { utilities as nestWinstonModuleUtilities } from 'nest-winston';
import { ecsFormat } from '@elastic/ecs-winston-format';

const isDevelopment = ['development', undefined].includes(process.env.NODE_ENV);

/**
 * Custom format ที่ inject service.name, environment และ hostname
 * ให้ทุก log line — ใช้ได้ทั้ง ECS และ JSON fallback
 */
const baseMetadata = winston.format((info) => {
  info['service.name'] = process.env.APP_NAME ?? 'nestjs-api-starterkit';
  info['service.environment'] = process.env.NODE_ENV ?? 'development';
  info['host.hostname'] = require('os').hostname();
  return info;
});

// ── Shared production format ─────────────────────────────────────────────────
const productionFormat = winston.format.combine(
  baseMetadata(),
  winston.format.errors({ stack: true }),
  ecsFormat({ convertReqRes: true }),
);

const developmentTransports: winston.transport[] = [
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.ms(),
      nestWinstonModuleUtilities.format.nestLike('NestJS', {
        colors: true,
        prettyPrint: true,
      }),
    ),
  }),
];

const productionTransports: winston.transport[] = [
  new winston.transports.Console({ format: productionFormat }),
  new winston.transports.File({
    filename: 'logs/app.log',
    maxsize: 10 * 1024 * 1024, // 10 MB
    maxFiles: 5,
    format: productionFormat,
  }),
  new winston.transports.File({
    filename: 'logs/error.log',
    level: 'error',
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
    format: productionFormat,
  }),
];

export const winstonConfig: winston.LoggerOptions = {
  level: isDevelopment ? 'debug' : 'info',
  defaultMeta: {
    'service.name': process.env.APP_NAME ?? 'nestjs-api-starterkit',
  },
  transports: isDevelopment ? developmentTransports : productionTransports,
};

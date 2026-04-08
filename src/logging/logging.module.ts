import { Global, Module } from '@nestjs/common';
import { WinstonModule } from 'nest-winston';
import { winstonConfig } from './logger.config';
import { LoggingInterceptor } from './logging.interceptor';

@Global()
@Module({
  imports: [WinstonModule.forRoot(winstonConfig)],
  providers: [LoggingInterceptor],
  exports: [WinstonModule, LoggingInterceptor],
})
export class LoggingModule {}

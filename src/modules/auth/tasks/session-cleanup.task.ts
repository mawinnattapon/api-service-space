import { Injectable, Inject, LoggerService } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { SessionsService } from '../sessions.service';

@Injectable()
export class SessionCleanupTask {
  constructor(
    private readonly sessionsService: SessionsService,
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService,
  ) {}

  /**
   * Runs every day at 3:00 AM — deletes all expired sessions.
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async handleCleanup(): Promise<void> {
    const deleted = await this.sessionsService.cleanupExpired();
    this.logger.log(
      `[SessionCleanup] Removed ${deleted} expired session(s)`,
      SessionCleanupTask.name,
    );
  }
}

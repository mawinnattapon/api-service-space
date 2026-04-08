import { Injectable, Inject, LoggerService } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';

export interface SendMailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

@Injectable()
export class MailService {
  constructor(
    private readonly config: ConfigService,
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService,
  ) {}

  /**
   * Placeholder – replace with Nodemailer / SendGrid / SES integration.
   */
  async sendMail(options: SendMailOptions): Promise<void> {
    this.logger.log(
      `[MailService] → to="${options.to}"  subject="${options.subject}"`,
      MailService.name,
    );
    // TODO: integrate transport (e.g. nodemailer)
  }
}

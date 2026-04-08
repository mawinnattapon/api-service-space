import { Module } from '@nestjs/common';
import { MailModule } from './mail/mail.module';
import { StorageModule } from './storage/storage.module';

/**
 * ProvidersModule — barrel module สำหรับ third-party integrations
 * เมื่อเพิ่ม provider ใหม่ (เช่น SmsModule, PaymentModule) ให้เพิ่มที่นี่
 */
@Module({
  imports: [
    MailModule,
    StorageModule,
    // เพิ่ม provider ใหม่ที่นี่ เช่น:
    // SmsModule,
    // PaymentModule,
  ],
  exports: [
    MailModule,
    StorageModule,
  ],
})
export class ProvidersModule {}

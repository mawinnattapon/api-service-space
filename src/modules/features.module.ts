import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';

/**
 * FeaturesModule — barrel module สำหรับรวม business feature modules ทั้งหมด
 * เมื่อเพิ่ม module ใหม่ (เช่น ProductsModule, OrdersModule) ให้ import และใส่ใน
 * imports/exports ที่นี่เพียงที่เดียว แล้ว app.module.ts จะได้รับโดยอัตโนมัติ
 */
@Module({
  imports: [
    AuthModule,
    UsersModule,
    // เพิ่ม module ใหม่ที่นี่ เช่น:
    // ProductsModule,
    // OrdersModule,
  ],
  exports: [
    AuthModule,
    UsersModule,
  ],
})
export class FeaturesModule {}

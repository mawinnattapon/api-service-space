import {
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Column,
} from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';

/**
 * Class decorator ที่ register audit columns (createdAt, createdBy, updatedAt, updatedBy, deletedAt)
 * ไว้ **หลัง** property decorators ของ entity → columns จะอยู่ลำดับท้ายใน database table
 *
 * Usage:
 * ```
 * @WithAudit()
 * @Entity('users')
 * export class User extends AuditEntity { ... }
 * ```
 */
export function WithAudit(): ClassDecorator {
  // eslint-disable-next-line @typescript-eslint/ban-types
  return (target: Function) => {
    // createdAt
    CreateDateColumn()(target.prototype, 'createdAt');
    ApiProperty()(target.prototype, 'createdAt');

    // createdBy
    Column({ type: 'varchar', nullable: true })(target.prototype, 'createdBy');
    ApiPropertyOptional()(target.prototype, 'createdBy');

    // updatedAt
    UpdateDateColumn()(target.prototype, 'updatedAt');
    ApiProperty()(target.prototype, 'updatedAt');

    // updatedBy
    Column({ type: 'varchar', nullable: true })(target.prototype, 'updatedBy');
    ApiPropertyOptional()(target.prototype, 'updatedBy');

    // deletedAt
    DeleteDateColumn({ select: false })(target.prototype, 'deletedAt');
    Exclude()(target.prototype, 'deletedAt');
  };
}

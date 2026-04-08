import { Entity, Column, PrimaryGeneratedColumn, Index } from 'typeorm';
import { Exclude } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../../../common/enums/user-role.enum';
import { AuditEntity } from '../../../common/entities/audit.entity';
import { WithAudit } from '../../../common/decorators/with-audit.decorator';

@WithAudit()
@Entity('users')
export class User extends AuditEntity {
  @ApiProperty({ example: 'uuid-v4' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'john@example.com' })
  @Index()
  @Column({ unique: true, length: 255 })
  email: string;

  @Exclude()
  @Column({ length: 255, select: false })
  password: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  @Column({ length: 100, nullable: true })
  fullName: string | null;

  @ApiProperty({ enum: UserRole, default: UserRole.USER })
  @Column({ type: 'enum', enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @ApiProperty({ default: true })
  @Column({ default: true })
  isActive: boolean;

  @ApiProperty({ default: false })
  @Column({ default: false })
  isVerified: boolean;
}

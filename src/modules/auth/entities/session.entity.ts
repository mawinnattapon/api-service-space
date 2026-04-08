import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
} from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { User } from '../../users/entities/user.entity';

@Entity('sessions')
export class Session {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty()
  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Index()
  @Column({ length: 255 })
  tokenHash: string;

  @ApiPropertyOptional({ example: 'Chrome on Windows' })
  @Column({ length: 255, nullable: true })
  deviceName: string | null;

  @ApiPropertyOptional({ example: '192.168.1.1' })
  @Column({ length: 45, nullable: true })
  ipAddress: string | null;

  @ApiProperty({ default: false })
  @Column({ default: false })
  isRevoked: boolean;

  @ApiProperty()
  @Index()
  @Column({ type: 'timestamp' })
  expiresAt: Date;

  @ApiProperty()
  @Column({ type: 'timestamp', nullable: true })
  lastActive: Date | null;

  @ApiProperty()
  @CreateDateColumn()
  createdAt: Date;
}

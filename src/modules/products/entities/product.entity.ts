import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AuditEntity } from '../../../common/entities/audit.entity';
import { WithAudit } from '../../../common/decorators/with-audit.decorator';
import { User } from '../../users/entities/user.entity';
import { ProductStatus } from '../enums/product-status.enum';

@WithAudit()
@Entity('products')
export class Product extends AuditEntity {
  @ApiProperty({ example: 'uuid-v4' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Wireless Mouse' })
  @Index()
  @Column({ length: 255 })
  name: string;

  @ApiPropertyOptional({ example: 'Ergonomic wireless mouse with USB receiver' })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ example: 299.99 })
  @Column({ type: 'decimal', precision: 12, scale: 2 })
  price: number;

  @ApiProperty({ example: 50 })
  @Column({ type: 'int', default: 0 })
  stock: number;

  @ApiProperty({ enum: ProductStatus, default: ProductStatus.ACTIVE })
  @Column({ type: 'enum', enum: ProductStatus, default: ProductStatus.ACTIVE })
  status: ProductStatus;

  /**
   * Array of public URL paths for product images, stored as JSON.
   * e.g. ["/uploads/products/uuid.jpg", "/uploads/products/uuid2.jpg"]
   */
  @ApiPropertyOptional({ type: [String] })
  @Column({ type: 'json', nullable: true })
  images: string[] | null;

  // ── Relation: Many products → One owner (User) ─────────────────────────────
  @ApiProperty({ example: 'uuid-v4' })
  @Index()
  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE', eager: false })
  @JoinColumn({ name: 'owner_id' })
  owner: User;
}

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Product } from './entities/product.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  PaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-meta.dto';
import {
  StorageFile,
  StorageService,
  UploadOptions,
} from '../../providers/storage/storage.service';
import { UserRole } from '../../common/enums/user-role.enum';

/** Allowed MIME types and size limit for product images */
const IMAGE_UPLOAD_OPTIONS: UploadOptions = {
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxSizeBytes: 5 * 1024 * 1024, // 5 MB
};

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    private readonly storage: StorageService,
  ) {}

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(
    dto: CreateProductDto,
    ownerId: string,
    imageFiles: StorageFile[] = [],
  ): Promise<Product> {
    const images = imageFiles.length
      ? await this.storage.uploadMany(imageFiles, 'products', IMAGE_UPLOAD_OPTIONS)
      : null;

    const product = this.productRepo.create({
      ...dto,
      stock: dto.stock ?? 0,
      ownerId,
      images,
    });
    return this.productRepo.save(product);
  }

  // ── Read ───────────────────────────────────────────────────────────────────

  async findAll(
    query: PaginationQueryDto,
  ): Promise<{ data: Product[]; meta: PaginationMeta }> {
    const { page = 1, limit = 20, sort = 'createdAt', order = 'DESC', search } = query;

    const where = search
      ? [
          { name: ILike(`%${search}%`) },
          { description: ILike(`%${search}%`) },
        ]
      : undefined;

    const [data, totalItems] = await this.productRepo.findAndCount({
      where,
      relations: { owner: true },
      skip: (page - 1) * limit,
      take: limit,
      order: { [sort]: order },
    });
    return {
      data,
      meta: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  async findOne(id: string): Promise<Product> {
    const product = await this.productRepo.findOne({
      where: { id },
      relations: { owner: true },
    });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return product;
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(
    id: string,
    dto: UpdateProductDto,
    requesterId: string,
    requesterRole: UserRole,
    imageFiles: StorageFile[] = [],
  ): Promise<Product> {
    const product = await this.findOne(id);
    this.assertOwnerOrAdmin(product, requesterId, requesterRole);

    if (imageFiles.length) {
      // Delete existing images then upload new ones
      await this.deleteImages(product);
      product.images = await this.storage.uploadMany(
        imageFiles,
        'products',
        IMAGE_UPLOAD_OPTIONS,
      );
    }

    Object.assign(product, dto);
    return this.productRepo.save(product);
  }

  // ── Images management ──────────────────────────────────────────────────────

  async addImages(
    id: string,
    requesterId: string,
    requesterRole: UserRole,
    imageFiles: StorageFile[],
  ): Promise<Product> {
    const product = await this.findOne(id);
    this.assertOwnerOrAdmin(product, requesterId, requesterRole);

    const newPaths = await this.storage.uploadMany(
      imageFiles,
      'products',
      IMAGE_UPLOAD_OPTIONS,
    );
    product.images = [...(product.images ?? []), ...newPaths];
    return this.productRepo.save(product);
  }

  async deleteImage(
    id: string,
    requesterId: string,
    requesterRole: UserRole,
    imagePath: string,
  ): Promise<Product> {
    const product = await this.findOne(id);
    this.assertOwnerOrAdmin(product, requesterId, requesterRole);

    await this.storage.delete(imagePath);
    product.images = (product.images ?? []).filter((p) => p !== imagePath);
    return this.productRepo.save(product);
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async remove(
    id: string,
    requesterId: string,
    requesterRole: UserRole,
  ): Promise<void> {
    const product = await this.findOne(id);
    this.assertOwnerOrAdmin(product, requesterId, requesterRole);
    await this.deleteImages(product);
    await this.productRepo.softDelete(id);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private assertOwnerOrAdmin(
    product: Product,
    requesterId: string,
    role: UserRole,
  ): void {
    if (role !== UserRole.ADMIN && product.ownerId !== requesterId) {
      throw new ForbiddenException('You do not own this product');
    }
  }

  private async deleteImages(product: Product): Promise<void> {
    if (product.images?.length) {
      await Promise.all(product.images.map((p) => this.storage.delete(p)));
    }
  }
}

import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiNoContentResponse,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import type { File as MulterFile } from 'multer';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-meta.dto';
import { JwtAuthGuard } from '../../core/guards/jwt-auth.guard';
import { RolesGuard } from '../../core/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

const MAX_IMAGE_COUNT = 5;

@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // ── POST /products (multipart/form-data) ───────────────────────────────────

  @Post()
  @ApiOperation({ summary: 'Create a product with optional images' })
  @ApiCreatedResponse({ description: 'Product created.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'Wireless Mouse' },
        description: { type: 'string' },
        price: { type: 'number', example: 299.99 },
        stock: { type: 'integer', example: 50 },
        status: { type: 'string', enum: ['active', 'inactive', 'out_of_stock'] },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: `Up to ${MAX_IMAGE_COUNT} images (JPEG/PNG/WebP, max 5 MB each)`,
        },
      },
      required: ['name', 'price'],
    },
  })
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGE_COUNT, { storage: memoryStorage() }),
  )
  create(
    @Body() dto: CreateProductDto,
    @UploadedFiles() files: MulterFile[],
    @CurrentUser() user: User,
  ) {
    const imageFiles = (files ?? []).map((f) => ({
      originalname: f.originalname,
      buffer: f.buffer,
      mimetype: f.mimetype,
      size: f.size,
    }));
    return this.productsService.create(dto, user.id, imageFiles);
  }

  // ── GET /products ──────────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List products with pagination' })
  @ApiOkResponse({ description: 'Paginated product list.' })
  findAll(@Query() query: PaginationQueryDto) {
    return this.productsService.findAll(query);
  }

  // ── GET /products/:id ──────────────────────────────────────────────────────

  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }

  // ── PATCH /products/:id (multipart/form-data) ──────────────────────────────

  @Patch(':id')
  @ApiOperation({ summary: 'Update a product (replaces all images if new ones provided)' })
  @ApiOkResponse({ description: 'Product updated.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        price: { type: 'number' },
        stock: { type: 'integer' },
        status: { type: 'string', enum: ['active', 'inactive', 'out_of_stock'] },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: 'Replaces ALL existing images when provided',
        },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGE_COUNT, { storage: memoryStorage() }),
  )
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @UploadedFiles() files: MulterFile[],
    @CurrentUser() user: User,
  ) {
    const imageFiles = (files ?? []).map((f) => ({
      originalname: f.originalname,
      buffer: f.buffer,
      mimetype: f.mimetype,
      size: f.size,
    }));
    return this.productsService.update(id, dto, user.id, user.role, imageFiles);
  }

  // ── POST /products/:id/images (add more images) ────────────────────────────

  @Post(':id/images')
  @ApiOperation({ summary: 'Append images to an existing product' })
  @ApiOkResponse({ description: 'Images added.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['images'],
      properties: {
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGE_COUNT, { storage: memoryStorage() }),
  )
  addImages(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: MulterFile[],
    @CurrentUser() user: User,
  ) {
    const imageFiles = (files ?? []).map((f) => ({
      originalname: f.originalname,
      buffer: f.buffer,
      mimetype: f.mimetype,
      size: f.size,
    }));
    return this.productsService.addImages(id, user.id, user.role, imageFiles);
  }

  // ── DELETE /products/:id/images/:imagePath ─────────────────────────────────

  @Delete(':id/images/:imagePath')
  @ApiOperation({ summary: 'Remove a single image from a product' })
  @ApiOkResponse({ description: 'Image removed.' })
  deleteImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imagePath') imagePath: string,
    @CurrentUser() user: User,
  ) {
    // imagePath is URL-encoded so decode it
    return this.productsService.deleteImage(
      id,
      user.id,
      user.role,
      decodeURIComponent(imagePath),
    );
  }

  // ── DELETE /products/:id ───────────────────────────────────────────────────

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a product (owner or admin only)' })
  @ApiNoContentResponse({ description: 'Product deleted.' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.productsService.remove(id, user.id, user.role);
  }
}

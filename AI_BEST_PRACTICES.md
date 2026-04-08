# AI Coding Best Practices — NestJS API Starter Kit

> ไฟล์นี้สำหรับให้ **developer** นำไปใส่เป็น system prompt / custom instructions / rules file ใน AI tools ที่ตัวเองใช้ (เช่น GitHub Copilot, Cursor, Windsurf, Claude, ChatGPT, etc.)
> เพื่อให้ AI เข้าใจโครงสร้างและ convention ของโปรเจกต์นี้ แล้วเขียนโค้ดออกมาตรงมาตรฐานเดียวกัน

---

## 1. Project Overview

This is a **NestJS 11** RESTful API Starter Kit using:
- TypeORM 0.3 + PostgreSQL 17
- JWT authentication with refresh token rotation (Passport)
- Winston logging in ECS format (Elasticsearch-ready)
- class-validator / class-transformer for DTOs
- Swagger / OpenAPI auto-generated docs
- Docker multi-stage builds

TypeScript config: `module: "commonjs"`, `target: "ES2023"`, `strictNullChecks: false`, `emitDecoratorMetadata: true`.

---

## 2. Directory Convention

```
src/
├── common/          # Shared code (decorators, DTOs, enums, utils, entities, interfaces, constants)
├── core/            # Infrastructure (config, guards, filters, interceptors, middleware, database, context)
├── logging/         # Winston logger config, logging interceptor, logging module
├── modules/         # Business feature modules
│   ├── features.module.ts   # Barrel module — register all feature modules here
│   ├── auth/
│   ├── users/
│   └── products/    # Example CRUD module with file upload
└── providers/       # Third-party integrations (mail, storage, payments, etc.)
    ├── providers.module.ts   # Barrel module — register all provider modules here
    ├── mail/
    └── storage/     # Pluggable: Local / MinIO via STORAGE_TYPE env
```

### Module Internal Structure

Every feature module follows this layout:

```
modules/<name>/
├── <name>.controller.ts
├── <name>.service.ts
├── <name>.module.ts
├── dto/
│   ├── create-<name>.dto.ts
│   └── update-<name>.dto.ts
├── entities/
│   └── <name>.entity.ts
├── enums/              # (optional) Module-specific enums
├── interfaces/         # (optional) Module-specific interfaces
├── strategies/         # (optional) Passport strategies
└── tasks/              # (optional) Scheduled tasks / cron jobs
```

---

## 3. Naming Conventions

| Item | Convention | Example |
|---|---|---|
| File | kebab-case with suffix | `create-product.dto.ts`, `jwt-auth.guard.ts` |
| Class | PascalCase with suffix | `CreateProductDto`, `JwtAuthGuard` |
| Entity | Singular PascalCase | `Product`, `User`, `Session` |
| Table | Plural snake_case | `products`, `users`, `sessions` |
| Columns | camelCase in code | `ownerId`, `fullName`, `isActive` |
| DB columns | snake_case (auto by SnakeNamingStrategy) | `owner_id`, `full_name`, `is_active` |
| Enum | PascalCase, values lowercase | `ProductStatus { ACTIVE = 'active' }` |
| Module file | `<name>.module.ts` | `products.module.ts` |
| Controller | `<name>.controller.ts` | `products.controller.ts` |
| Service | `<name>.service.ts` | `products.service.ts` |
| Decorator | kebab-case + `.decorator.ts` | `current-user.decorator.ts` |
| Guard | kebab-case + `.guard.ts` | `jwt-auth.guard.ts` |
| Interceptor | kebab-case + `.interceptor.ts` | `logging.interceptor.ts` |
| Filter | kebab-case + `.filter.ts` | `http-exception.filter.ts` |
| Middleware | kebab-case + `.middleware.ts` | `correlation-id.middleware.ts` |
| Provider impl | `<name>.<type>-provider.ts` | `local.storage-provider.ts` |

---

## 4. Entity Pattern

All business entities MUST:
1. Extend `AuditEntity` (abstract class for type safety)
2. Use `@WithAudit()` class decorator (registers audit columns at the end of the table)
3. Use `@Entity('table_name')` with plural snake_case table name
4. Use `PrimaryGeneratedColumn('uuid')` for IDs
5. Use `@ApiProperty()` / `@ApiPropertyOptional()` for Swagger

```typescript
import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AuditEntity } from '../../../common/entities/audit.entity';
import { WithAudit } from '../../../common/decorators/with-audit.decorator';

@WithAudit()
@Entity('products')
export class Product extends AuditEntity {
  @ApiProperty({ example: 'uuid-v4' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Product Name' })
  @Column({ length: 255 })
  name: string;

  @ApiPropertyOptional()
  @Column({ type: 'text', nullable: true })
  description: string | null;
}
```

**Audit fields** (`createdAt`, `createdBy`, `updatedAt`, `updatedBy`, `deletedAt`) are auto-registered by `@WithAudit()` — DO NOT declare them in the entity class.

**Exceptions** — entities that do NOT need audit trail (like `Session`) skip `@WithAudit()` and `extends AuditEntity`.

---

## 5. DTO Pattern

- Use `class-validator` decorators for validation
- Use `@ApiProperty()` / `@ApiPropertyOptional()` for Swagger
- Use `@Type(() => Number)` for query params that need type conversion
- Use `@Transform()` for custom transformations (e.g. trim, lowercase)
- `UpdateDto` always extends `PartialType(CreateDto)` from `@nestjs/swagger`

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductDto {
  @ApiProperty({ example: 'Product Name' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 299.99 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;
}
```

```typescript
import { PartialType } from '@nestjs/swagger';
import { CreateProductDto } from './create-product.dto';

export class UpdateProductDto extends PartialType(CreateProductDto) {}
```

---

## 6. Service Pattern

- Inject repository via `@InjectRepository(Entity)`
- Use `PaginationQueryDto` for list methods (page, limit, sort, order, search)
- Return `{ data, meta }` for paginated results
- Use `ILike` from TypeORM for case-insensitive search
- Use dynamic sort: `order: { [sort]: order }` — never hardcode sort field
- Throw NestJS built-in exceptions: `NotFoundException`, `ConflictException`, `ForbiddenException`
- Use `softDelete()` for deletion (never `delete()` or `remove()`)

```typescript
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
```

---

## 7. Controller Pattern

- Use `@ApiTags('Name')` for Swagger grouping
- Use `@ApiBearerAuth()` for authenticated routes
- Use `@UseGuards(JwtAuthGuard, RolesGuard)` at class level
- Use `@Public()` to skip auth for specific routes
- Use `@Roles(UserRole.ADMIN)` for admin-only routes
- Use `@CurrentUser()` to get the authenticated user
- Use `ParseUUIDPipe` for UUID path params
- Use `@HttpCode(HttpStatus.NO_CONTENT)` for delete endpoints
- For file upload: use `@UseInterceptors(FilesInterceptor(...))` with `memoryStorage()`
- Always `@ApiConsumes('multipart/form-data')` + `@ApiBody({ schema })` for upload endpoints

```typescript
@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'List products with pagination' })
  @ApiOkResponse({ description: 'Paginated product list.' })
  findAll(@Query() query: PaginationQueryDto) {
    return this.productsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete product' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.productsService.remove(id, user.id, user.role);
  }
}
```

---

## 8. Module Registration

- Every feature module registers in `src/modules/features.module.ts` (both `imports` and `exports`)
- Every provider module registers in `src/providers/providers.module.ts`
- NEVER import feature modules directly in `app.module.ts` — use barrel modules
- Cross-module dependencies: import the module's `Module` class, not individual services

```typescript
// features.module.ts
@Module({
  imports: [AuthModule, UsersModule, ProductsModule],
  exports: [AuthModule, UsersModule, ProductsModule],
})
export class FeaturesModule {}
```

---

## 9. Authentication & Authorization

- All routes are **protected by default** (global JwtAuthGuard)
- Use `@Public()` to make a route public (skip JWT check)
- Use `@Roles(UserRole.ADMIN)` to restrict to specific roles
- Access current user: `@CurrentUser()` returns full `User` entity, `@CurrentUser('id')` returns just the ID
- Token format: `Authorization: Bearer <jwt-access-token>`

```typescript
@Post()
@Roles(UserRole.ADMIN)                           // Admin only
create(@Body() dto: CreateUserDto) { ... }

@Post('login')
@Public()                                         // No auth required
login(@Body() dto: LoginDto) { ... }

@Get('profile')
getProfile(@CurrentUser() user: User) { ... }     // Any authenticated user

@Delete(':id')
remove(@Param('id') id: string, @CurrentUser('id') userId: string) { ... }
```

---

## 10. Response Format

All responses are auto-wrapped by `TransformInterceptor`.
- **DO NOT** manually wrap responses in `{ success, data }` — the interceptor does this
- **DO** return raw data/objects from service methods
- For paginated results, return `{ data: T[], meta: PaginationMeta }` — the interceptor extracts and wraps them
- Use `@SkipTransform()` to opt out (e.g. file downloads, streaming)

---

## 11. Error Handling

- All exceptions are caught by `GlobalExceptionFilter`
- Throw NestJS built-in exceptions — they auto-format correctly:
  - `NotFoundException('Resource not found')`
  - `ConflictException('Email already registered')`
  - `ForbiddenException('You do not own this resource')`
  - `BadRequestException('Invalid input')`
- For validation errors, `class-validator` throws automatically (configured globally via `ValidationPipe`)
- **DO NOT** create custom exception classes unless truly necessary

---

## 12. Storage / File Upload

- Inject `StorageService` for file operations — never interact with `IStorageProvider` directly
- `StorageService.upload(file, folder, options)` — validates, generates UUID filename, delegates to provider
- `StorageService.delete(publicPath)` — removes file from active provider
- Allowed MIME types and max size are passed via `UploadOptions`
- Storage provider switches via `STORAGE_TYPE` env — no code changes needed

```typescript
const IMAGE_UPLOAD_OPTIONS: UploadOptions = {
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxSizeBytes: 5 * 1024 * 1024, // 5 MB
};

// In service
const urls = await this.storage.uploadMany(files, 'products', IMAGE_UPLOAD_OPTIONS);
```

---

## 13. Logging

- **DO NOT** use `console.log()` — use NestJS `Logger` or inject Winston
- For structured ECS logging (request/response, errors), the framework handles it automatically
- For custom business logs in services, use NestJS Logger:

```typescript
private readonly logger = new Logger(ProductsService.name);
this.logger.log('Product created');
this.logger.warn('Stock is low');
this.logger.error('Payment failed', error.stack);
```

---

## 14. Environment Variables

- All env vars are validated via Joi in `src/core/config/env.validation.ts`
- When adding new env vars:
  1. Add to `env.validation.ts` with proper Joi schema
  2. Add to `.env.example` with description/default
  3. Inject via `ConfigService.get<T>('VAR_NAME')` in code

---

## 15. Database Conventions

- Use TypeORM `Repository` pattern (not `QueryBuilder` unless necessary)
- Snake-case naming strategy is applied globally — camelCase in code = snake_case in DB
- Use `ILike` for case-insensitive search (PostgreSQL)
- Use `softDelete()` for all deletions
- Relations: always specify `onDelete` behavior explicitly
- Auto-load entities is enabled — no need to register entities in module
- Use `synchronize: true` ONLY in development

---

## 16. Adding a New Feature Module (Checklist)

1. **Entity**: Create in `modules/<name>/entities/<name>.entity.ts`
   - Extend `AuditEntity`, use `@WithAudit()`, `PrimaryGeneratedColumn('uuid')`
2. **Enum** (if needed): Create in `modules/<name>/enums/<name>-status.enum.ts`
3. **DTOs**: Create `create-<name>.dto.ts` and `update-<name>.dto.ts`
   - Update extends `PartialType(Create)`
4. **Service**: Create `<name>.service.ts`
   - CRUD methods, use `PaginationQueryDto`, return `{ data, meta }` for lists
5. **Controller**: Create `<name>.controller.ts`
   - `@ApiTags`, `@ApiBearerAuth`, `@UseGuards`, proper HTTP methods & status codes
6. **Module**: Create `<name>.module.ts`
   - Import `TypeOrmModule.forFeature([Entity])`, plus any needed modules
7. **Register**: Add to `features.module.ts` (imports + exports)
8. **Test**: `npx tsc --noEmit` — must pass with zero errors

---

## 17. DO NOTs (Common Mistakes)

- **DON'T** import from `typeorm` for `FindOperator` — use `ILike`, `Like`, `In` etc. directly
- **DON'T** hardcode sort fields — always destructure from `PaginationQueryDto`
- **DON'T** use `@Res()` decoration — it breaks `TransformInterceptor`. Return values from the method instead
- **DON'T** use `repository.delete()` — use `repository.softDelete()` for audit trail
- **DON'T** store plaintext passwords or tokens — always hash with bcrypt
- **DON'T** import feature modules directly in `app.module.ts` — use barrel modules
- **DON'T** create custom `HttpException` subclasses — use NestJS built-in exceptions
- **DON'T** use `console.log` — use NestJS `Logger`
- **DON'T** manually wrap responses in `{ success, data }` — `TransformInterceptor` does this
- **DON'T** set `module: "nodenext"` in tsconfig — MUST be `"commonjs"`

# CLAUDE.md — NestJS API Starter Kit

## Project Overview

NestJS 11 RESTful API starter kit with TypeORM 0.3 + PostgreSQL 17, JWT auth (access + refresh token rotation), Winston ECS logging, Swagger docs, and pluggable file storage (Local / MinIO).

- TypeScript: `module: "commonjs"`, `target: "ES2023"`, `strictNullChecks: false`, `emitDecoratorMetadata: true`
- API prefix: `/api`, versioned via URI (`/api/v1/...`)
- Swagger: `http://localhost:3000/api/v1/docs`
- Default seed: `admin@example.com` / `Admin@1234`

---

## Key Commands

```bash
npm run start:dev        # Dev with watch mode
npm run build            # Compile TypeScript
npm run start:prod       # Run compiled output
npm run lint             # ESLint + fix
npm run test             # Unit tests (Jest)
npm run test:e2e         # End-to-end tests
npm run test:cov         # Coverage report
npm run seed             # Seed admin user
npx tsc --noEmit         # Type-check only (run after any change)

# TypeORM migrations
npm run migration:generate -- migrations/<MigrationName>
npm run migration:run
npm run migration:revert

# Docker
docker-compose -f docker-compose.dev.yml up -d   # PostgreSQL + pgAdmin (dev)
docker-compose up -d                              # Production
```

---

## Directory Structure

```
src/
├── main.ts                 # Bootstrap, Swagger, static files, Helmet, CORS, ValidationPipe
├── app.module.ts           # Root module — global guards, interceptors, filters, middleware
├── common/                 # Shared: decorators, DTOs, entities, enums, interfaces, utils, constants
├── core/                   # Infrastructure: config (Joi), guards, filters, interceptors, middleware, DB, context
├── logging/                # Winston config, LoggingInterceptor, LoggingModule
├── modules/                # Business features
│   ├── features.module.ts  # Barrel — all feature modules registered here
│   ├── auth/
│   ├── users/
│   └── products/
└── providers/              # Third-party integrations
    ├── providers.module.ts # Barrel — all provider modules registered here
    ├── mail/
    └── storage/            # Pluggable: Local / MinIO via STORAGE_TYPE env
```

### Feature Module Internal Layout

```
modules/<name>/
├── <name>.controller.ts
├── <name>.service.ts
├── <name>.module.ts
├── dto/
│   ├── create-<name>.dto.ts
│   └── update-<name>.dto.ts
├── entities/<name>.entity.ts
├── enums/          # optional
├── interfaces/     # optional
├── strategies/     # optional (Passport)
└── tasks/          # optional (cron jobs)
```

---

## Request Lifecycle

```
Request
  → CorrelationIdMiddleware (generate x-correlation-id)
  → RequestContextMiddleware (AsyncLocalStorage)
  → ThrottlerGuard → JwtAuthGuard → RolesGuard
  → RequestContextInterceptor → LoggingInterceptor
  → Controller → Service → Repository
  → TransformInterceptor (wrap response envelope)
  → LoggingInterceptor (log response)
```

---

## Naming Conventions

| Item | Convention | Example |
|---|---|---|
| File | kebab-case + suffix | `create-product.dto.ts`, `jwt-auth.guard.ts` |
| Class | PascalCase + suffix | `CreateProductDto`, `JwtAuthGuard` |
| Entity | Singular PascalCase | `Product`, `User` |
| Table | Plural snake_case | `products`, `users` |
| Code columns | camelCase | `ownerId`, `fullName` |
| DB columns | snake_case (auto via SnakeNamingStrategy) | `owner_id`, `full_name` |
| Enum values | UPPER_SNAKE | `ProductStatus.ACTIVE = 'active'` |

---

## Entity Pattern

All business entities MUST:
1. `extend AuditEntity` (abstract, provides TypeScript types only)
2. Use `@WithAudit()` class decorator (registers audit columns via TypeORM metadata)
3. `@Entity('table_name')` — plural snake_case
4. `@PrimaryGeneratedColumn('uuid')` for IDs
5. `@ApiProperty()` / `@ApiPropertyOptional()` for Swagger

```typescript
@WithAudit()
@Entity('products')
export class Product extends AuditEntity {
  @ApiProperty({ example: 'uuid-v4' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty()
  @Column({ length: 255 })
  name: string;
}
```

**DO NOT** declare `createdAt`, `updatedAt`, `deletedAt`, `createdBy`, `updatedBy` in the entity — `@WithAudit()` handles them.

Entities that don't need audit trail (e.g. `Session`) skip `@WithAudit()` and `extends AuditEntity`.

---

## DTO Pattern

- `class-validator` decorators for validation
- `@ApiProperty()` / `@ApiPropertyOptional()` for Swagger
- `@Type(() => Number)` for numeric query params
- `@Transform()` for custom transforms (trim, lowercase)
- `UpdateDto` always: `export class UpdateXxxDto extends PartialType(CreateXxxDto) {}`
  - Import `PartialType` from `@nestjs/swagger` (not `@nestjs/mapped-types`)

---

## Service Pattern

- Inject: `@InjectRepository(Entity) private readonly repo: Repository<Entity>`
- List methods: accept `PaginationQueryDto`, return `{ data: T[], meta: PaginationMeta }`
- Search: use `ILike` from `typeorm` (case-insensitive, PostgreSQL)
- Dynamic sort: `order: { [sort]: order }` — never hardcode
- Delete: `repo.softDelete(id)` — NEVER `delete()` or `remove()`
- Throw NestJS built-ins: `NotFoundException`, `ConflictException`, `ForbiddenException`, `BadRequestException`

```typescript
async findAll(query: PaginationQueryDto): Promise<{ data: T[]; meta: PaginationMeta }> {
  const { page = 1, limit = 20, sort = 'createdAt', order = 'DESC', search } = query;
  const where = search ? [{ name: ILike(`%${search}%`) }] : undefined;
  const [data, totalItems] = await this.repo.findAndCount({
    where, skip: (page - 1) * limit, take: limit, order: { [sort]: order },
  });
  return { data, meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}
```

---

## Controller Pattern

- `@ApiTags('Name')`, `@ApiBearerAuth()`, `@UseGuards(JwtAuthGuard, RolesGuard)` at class level
- `@Public()` — skip JWT for specific routes
- `@Roles(UserRole.ADMIN)` — restrict to role
- `@CurrentUser()` — get full User entity; `@CurrentUser('id')` — get just the ID
- `@Param('id', ParseUUIDPipe)` for UUID path params
- `@HttpCode(HttpStatus.NO_CONTENT)` for DELETE endpoints
- File upload: `@UseInterceptors(FilesInterceptor(...))` with `memoryStorage()` + `@ApiConsumes('multipart/form-data')`
- DO NOT use `@Res()` — breaks `TransformInterceptor`; return values directly

---

## Authentication & Authorization

- All routes are **protected by default** (global `JwtAuthGuard`)
- Use `@Public()` to open a route publicly
- Token: `Authorization: Bearer <jwt-access-token>`
- Refresh tokens are NOT JWTs — `crypto.randomBytes(64).toString('hex')`, bcrypt-hashed in DB
- Session cleanup runs as a scheduled task (`session-cleanup.task.ts`)

---

## Response Format

`TransformInterceptor` auto-wraps all responses. **DO NOT** manually wrap in `{ success, data }`.

- Return raw data from service methods
- For paginated results, return `{ data: T[], meta: PaginationMeta }` — interceptor handles it
- Use `@SkipTransform()` to opt out (file downloads, streaming)

---

## Error Handling

- `GlobalExceptionFilter` catches all exceptions
- Only throw NestJS built-in exceptions — they auto-format
- DO NOT create custom `HttpException` subclasses
- Validation errors are thrown automatically by the global `ValidationPipe`

---

## Storage / File Upload

- Always use `StorageService` — never call `IStorageProvider` directly
- `storage.upload(file, folder, options)` — validates, UUID filename, delegates to provider
- `storage.uploadMany(files, folder, options)` — batch upload
- `storage.delete(publicPath)` — removes from active provider
- Switch provider via `STORAGE_TYPE=local|minio` — no code changes needed

---

## Logging

- DO NOT use `console.log()` — use NestJS `Logger`
- ECS JSON format in staging/production; pretty-print in development
- Logs: `logs/app.log` (all) and `logs/error.log` (errors), 10 MB rotation, 5 files
- For structured ECS logging (request/response), the framework handles it automatically

```typescript
private readonly logger = new Logger(ProductsService.name);
this.logger.log('Product created');
this.logger.error('Failed', error.stack);
```

---

## Environment Variables

All env vars validated via Joi in `src/core/config/env.validation.ts`.

When adding a new env var:
1. Add to `env.validation.ts` with Joi schema
2. Add to `.env.example` with description/default
3. Inject via `ConfigService.get<T>('VAR_NAME')`

Required: `DB_HOST`, `DB_USER`, `DB_PASS`, `DB_NAME`, `JWT_SECRET` (min 32 chars), `JWT_REFRESH_SECRET` (min 32 chars).

---

## Module Registration

- Register every new feature module in `src/modules/features.module.ts` (both `imports` and `exports`)
- Register every new provider module in `src/providers/providers.module.ts`
- NEVER import feature or provider modules directly in `app.module.ts`
- Cross-module dependency: import the Module class, not individual services

---

## Adding a New Feature Module (Checklist)

1. Entity: `modules/<name>/entities/<name>.entity.ts` — extend `AuditEntity`, `@WithAudit()`, UUID PK
2. Enum (if needed): `modules/<name>/enums/<name>-status.enum.ts`
3. DTOs: `create-<name>.dto.ts` + `update-<name>.dto.ts` (PartialType)
4. Service: CRUD with `PaginationQueryDto`, return `{ data, meta }` for lists
5. Controller: `@ApiTags`, `@ApiBearerAuth`, `@UseGuards`, correct HTTP methods and status codes
6. Module: `TypeOrmModule.forFeature([Entity])` + dependencies
7. Register: add to `features.module.ts`
8. Type-check: `npx tsc --noEmit` — must pass with zero errors

---

## Critical DO NOTs

- **DON'T** use `@Res()` in controllers — breaks `TransformInterceptor`
- **DON'T** use `repository.delete()` — always `softDelete()`
- **DON'T** manually wrap responses in `{ success, data }`
- **DON'T** import feature modules in `app.module.ts` — use barrel modules
- **DON'T** create custom `HttpException` subclasses
- **DON'T** use `console.log()` — use NestJS `Logger`
- **DON'T** store plaintext passwords or tokens — always bcrypt
- **DON'T** hardcode sort fields — always destructure from `PaginationQueryDto`
- **DON'T** set `module: "nodenext"` in tsconfig — must be `"commonjs"`
- **DON'T** use `synchronize: true` in production TypeORM config — use migrations

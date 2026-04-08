# NestJS API Starter Kit

Production-ready RESTful API starter built with **NestJS 11**, **TypeORM 0.3**, **PostgreSQL 17**, **JWT Authentication**, **Winston Logging (ECS)**, and **Swagger**.

## Tech Stack

| Category | Technology |
|---|---|
| Framework | NestJS 11 (Express) |
| Language | TypeScript (ES2023, CommonJS) |
| Database | PostgreSQL 17 + TypeORM 0.3 |
| Auth | JWT + Passport (access + refresh token rotation) |
| Validation | class-validator + class-transformer |
| Logging | Winston + ECS format (Elasticsearch-ready) |
| Docs | Swagger / OpenAPI at `/api/v1/docs` |
| Storage | Pluggable — Local disk / MinIO (S3-compatible) |
| Security | Helmet, CORS, Rate Limiting, bcrypt |
| Container | Docker multi-stage build + docker-compose |

---

## Project Structure

```
src/
├── main.ts                          # Bootstrap, Swagger, static files
├── app.module.ts                    # Root module wiring
│
├── common/                          # Shared across all modules
│   ├── constants/                   # App-wide constants
│   ├── decorators/                  # @Public, @Roles, @CurrentUser, @WithAudit, @SkipTransform
│   ├── dto/                         # PaginationQueryDto, PaginationMeta
│   ├── entities/                    # AuditEntity (abstract)
│   ├── enums/                       # UserRole
│   ├── interfaces/                  # BaseResponse
│   └── utils/                       # maskSensitiveFields
│
├── core/                            # Infrastructure concerns
│   ├── config/                      # Joi env validation
│   ├── context/                     # AsyncLocalStorage (RequestContext)
│   ├── database/                    # TypeORM module, data-source, seed, subscribers
│   ├── filters/                     # GlobalExceptionFilter
│   ├── guards/                      # JwtAuthGuard, RolesGuard
│   ├── interceptors/                # TransformInterceptor
│   └── middleware/                   # CorrelationIdMiddleware
│
├── logging/                         # Winston config, LoggingInterceptor, LoggingModule
│
├── modules/                         # Business features
│   ├── features.module.ts           # Barrel — aggregates all feature modules
│   ├── auth/                        # Login, Register, Refresh, Logout, Sessions
│   ├── users/                       # User CRUD (Admin)
│   └── products/                    # Product CRUD (example with file upload)
│
└── providers/                       # Third-party integrations
    ├── providers.module.ts          # Barrel — aggregates all provider modules
    ├── mail/                        # Mail service (placeholder)
    └── storage/                     # Pluggable file storage (Local / MinIO)
```

---

## Quick Start

### Prerequisites

- Node.js 22+
- PostgreSQL 17 (or use Docker)
- npm 10+

### 1. Clone & Install

```bash
git clone <repo-url>
cd nestjs-api-starterkit
npm install
```

### 2. Environment

```bash
cp .env.example .env
# Edit .env with your database credentials and JWT secrets
```

### 3. Run with Docker (recommended)

```bash
# Development (PostgreSQL + pgAdmin)
docker-compose -f docker-compose.dev.yml up -d

# Production
docker-compose up -d
```

### 4. Run Locally

```bash
# Development (watch mode)
npm run start:dev

# Production
npm run build
npm run start:prod
```

### 5. Seed Database

```bash
npm run seed
# Creates admin user: admin@example.com / Admin@1234
```

### 6. Open API Docs

```
http://localhost:3000/api/v1/docs
```

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development` / `staging` / `production` |
| `PORT` | No | `3000` | Server port |
| `APP_NAME` | No | `nestjs-api-starterkit` | Service name in logs |
| **Database** | | | |
| `DB_HOST` | Yes | — | PostgreSQL host |
| `DB_PORT` | No | `5432` | PostgreSQL port |
| `DB_USER` | Yes | — | Database user |
| `DB_PASS` | Yes | — | Database password |
| `DB_NAME` | Yes | — | Database name |
| **JWT** | | | |
| `JWT_SECRET` | Yes | — | Access token secret (min 32 chars) |
| `JWT_EXPIRES_IN` | No | `15m` | Access token TTL |
| `JWT_REFRESH_SECRET` | Yes | — | Refresh token secret (min 32 chars) |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token TTL |
| **Rate Limiting** | | | |
| `THROTTLE_TTL` | No | `60000` | Window in ms |
| `THROTTLE_LIMIT` | No | `10` | Max requests per window |
| **Storage** | | | |
| `STORAGE_TYPE` | No | `local` | `local` or `minio` |
| `STORAGE_LOCAL_PATH` | No | `uploads` | Local disk path |
| `STORAGE_PUBLIC_URL` | No | `/uploads` | Public URL prefix |
| `MINIO_ENDPOINT` | When minio | — | MinIO server host |
| `MINIO_PORT` | No | `9000` | MinIO port |
| `MINIO_USE_SSL` | No | `false` | Enable SSL |
| `MINIO_ACCESS_KEY` | When minio | — | Access key |
| `MINIO_SECRET_KEY` | When minio | — | Secret key |
| `MINIO_BUCKET` | When minio | — | Bucket name |
| `MINIO_PUBLIC_URL` | No | — | Public URL for downloads |
| **Mail** | | | |
| `MAIL_HOST` | No | — | SMTP host |
| `MAIL_PORT` | No | `587` | SMTP port |
| `MAIL_USER` | No | — | SMTP user |
| `MAIL_PASS` | No | — | SMTP password |
| `MAIL_FROM` | No | — | From address |

---

## API Endpoints

### Auth (`/api/v1/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/register` | Public | Register new account |
| POST | `/login` | Public | Login (returns token pair) |
| POST | `/refresh` | Public | Refresh token (rotation) |
| POST | `/logout` | Bearer | Revoke single session |
| POST | `/logout-all` | Bearer | Revoke all sessions |
| GET | `/sessions` | Bearer | List active sessions |

### Users (`/api/users`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/` | Admin | Create user |
| GET | `/` | Admin | List users (paginated, searchable, sortable) |
| GET | `/:id` | Bearer | Get user by ID |
| PATCH | `/:id` | Bearer | Update user |
| DELETE | `/:id` | Admin | Soft-delete user |

### Products (`/api/products`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/` | Bearer | Create product (multipart/form-data with images) |
| GET | `/` | Bearer | List products (paginated, searchable, sortable) |
| GET | `/:id` | Bearer | Get product by ID |
| PATCH | `/:id` | Owner/Admin | Update product (replaces images if provided) |
| POST | `/:id/images` | Owner/Admin | Append images to product |
| DELETE | `/:id/images/:path` | Owner/Admin | Remove single image |
| DELETE | `/:id` | Owner/Admin | Soft-delete product |

### Pagination & Filtering

All list endpoints support:

```
GET /api/products?page=1&limit=10&sort=price&order=ASC&search=mouse
```

| Param | Type | Default | Description |
|---|---|---|---|
| `page` | number | `1` | Page number |
| `limit` | number | `20` | Items per page (max 100) |
| `sort` | string | `createdAt` | Sort field |
| `order` | `ASC` / `DESC` | `DESC` | Sort direction |
| `search` | string | — | Search term (auto trimmed & lowercased) |

---

## Response Format

### Success

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Success",
  "data": { },
  "correlationId": "uuid"
}
```

### Paginated

```json
{
  "success": true,
  "statusCode": 200,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 100,
    "totalPages": 5
  },
  "correlationId": "uuid"
}
```

### Error

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "details": ["email must be an email"],
  "path": "/api/users",
  "timestamp": "2026-04-08T10:00:00.000Z",
  "correlationId": "uuid"
}
```

---

## Architecture Highlights

### Request Lifecycle

```
Request
  → CorrelationIdMiddleware (generate/pass x-correlation-id)
  → RequestContextMiddleware (store in AsyncLocalStorage)
  → ThrottlerGuard (rate limit)
  → JwtAuthGuard (authenticate — skip if @Public)
  → RolesGuard (authorize — skip if no @Roles)
  → RequestContextInterceptor (attach userId to context)
  → LoggingInterceptor (log request — ECS format)
  → Controller → Service → Repository
  → TransformInterceptor (wrap in success envelope)
  → LoggingInterceptor (log response)
  → Response
```

### Audit Trail

Entities extending `AuditEntity` with `@WithAudit()` decorator automatically get:
- `createdAt`, `updatedAt`, `deletedAt` (managed by TypeORM)
- `createdBy`, `updatedBy` (auto-populated by `AuditSubscriber` from `RequestContext`)

### Token Rotation

```
Login → accessToken (JWT, 15m) + refreshToken (random hex, 7d)
          ↓
Refresh → revoke old session → issue new token pair
          ↓
Logout → revoke session / Logout-all → revoke all sessions
```

Refresh tokens are **not JWTs** — they are `crypto.randomBytes(64).toString('hex')`, hashed with bcrypt before storage.

### Storage Provider Pattern

```
STORAGE_TYPE=local → LocalStorageProvider (disk)
STORAGE_TYPE=minio → MinioStorageProvider (S3-compatible)
```

To add a new provider (e.g. AWS S3):
1. Create `src/providers/storage/providers/s3.storage-provider.ts` implementing `IStorageProvider`
2. Add a case in `StorageModule` factory
3. Set `STORAGE_TYPE=s3`

ProductsService and other consumers call `StorageService` — no code changes needed when switching providers.

---

## Logging (Elasticsearch-ready)

- **Development**: Pretty-print console (NestJS colors)
- **Staging/Production**: ECS JSON format (console + file)

File transports:
- `logs/app.log` — all levels (10 MB rotation, 5 files)
- `logs/error.log` — errors only (10 MB rotation, 5 files)

ECS fields emitted: `trace.id`, `http.request.*`, `http.response.*`, `url.*`, `user.id`, `event.duration`, `error.*`

Logs are directly ingestible by **Filebeat → Elasticsearch → Kibana**.

---

## Docker

### Development

```bash
docker-compose -f docker-compose.dev.yml up -d
```

Services:
- **PostgreSQL 16** — `localhost:5432`
- **pgAdmin 4** — `localhost:5050` (admin@admin.com / admin)

### Production

```bash
docker-compose up -d
```

Multi-stage Dockerfile:
1. **Builder** — Node 22 Alpine, install deps, compile TypeScript
2. **Production** — Node 22 Alpine, production deps only, copy dist

---

## Scripts

```bash
npm run start:dev      # Development with watch mode
npm run start:prod     # Production (from dist/)
npm run build          # Compile TypeScript
npm run seed           # Seed admin user
npm run lint           # ESLint
npm run test           # Unit tests
npm run test:e2e       # End-to-end tests
npm run test:cov       # Test coverage
```

---

## Adding a New Module

1. Create `src/modules/your-module/` with entity, DTOs, service, controller, module
2. Use `@WithAudit()` + `extends AuditEntity` on entities for audit trail
3. Import your module in `src/modules/features.module.ts`
4. That's it — barrel module pattern handles the rest

---

## License

MIT

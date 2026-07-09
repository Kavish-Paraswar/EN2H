# Booking Platform API

> **EN2H Software Engineer Intern (NestJS) — Technical Assessment**
> Built by **Kavish Paraswar**

A production-quality REST API for managing bookable services and customer bookings, built with NestJS, TypeScript, PostgreSQL, and Prisma ORM.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Architecture](#architecture)
- [Folder Structure](#folder-structure)
- [Technology Stack](#technology-stack)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Database Setup & Migrations](#database-setup--migrations)
- [Running Locally](#running-locally)
- [Docker Setup](#docker-setup)
- [Running Tests](#running-tests)
- [Swagger / API Documentation](#swagger--api-documentation)
- [API Reference](#api-reference)
- [Design Decisions](#design-decisions)
- [Business Rules](#business-rules)
- [Security Measures](#security-measures)
- [Future Improvements](#future-improvements)

---

## Project Overview

The Booking Platform API allows:
- **Authenticated users** to manage services (create, update, delete).
- **Anyone** (unauthenticated) to view services and create/view/cancel bookings.
- **Authenticated admins** to manage booking status (confirm, complete).

The system enforces strict business rules around booking validity (no past dates, no duplicate slots, active service required) and provides paginated, filtered, sortable API responses.

---

## Architecture

The project follows **feature-based modular architecture** — each feature is self-contained and loosely coupled:

```
┌─────────────────────────────────────────────────┐
│                  HTTP Request                    │
└──────────────────────┬──────────────────────────┘
                       │
              ┌────────▼────────┐
              │   main.ts       │  Helmet, CORS, Compression,
              │   (Bootstrap)   │  ValidationPipe, Swagger
              └────────┬────────┘
                       │
              ┌────────▼────────┐
              │    AppModule    │  Global: Guard, Filter, Interceptor
              └────────┬────────┘
              ┌────────┼─────────┬─────────┐
              ▼        ▼         ▼         ▼
          AuthModule  UsersModule ServicesModule BookingsModule
              │                      │              │
              └──────── PrismaModule (Global) ──────┘
```

**Key patterns used:**
- **Global JWT Guard** — auth is opt-out (secure by default), routes use `@Public()` to bypass
- **Global Exception Filter** — single place to format all errors
- **Global Transform Interceptor** — single place to wrap all responses
- **Service ownership enforcement** — only the creator can modify their service
- **Refresh token rotation** — each use invalidates the old token

---

## Folder Structure

```
src/
├── modules/
│   ├── auth/
│   │   ├── dto/              # register, login, refresh-token DTOs
│   │   ├── strategies/       # jwt.strategy.ts, jwt-refresh.strategy.ts
│   │   ├── auth.service.ts
│   │   ├── auth.controller.ts
│   │   └── auth.module.ts
│   ├── users/
│   │   ├── users.service.ts  # internal — no public controller
│   │   └── users.module.ts
│   ├── services/
│   │   ├── dto/              # create, update, query DTOs
│   │   ├── services.service.ts
│   │   ├── services.controller.ts
│   │   └── services.module.ts
│   └── bookings/
│       ├── dto/              # create, update-status, query DTOs
│       ├── bookings.service.ts
│       ├── bookings.controller.ts
│       └── bookings.module.ts
├── common/
│   ├── decorators/           # @CurrentUser(), @Public()
│   ├── guards/               # JwtAuthGuard (global)
│   ├── filters/              # HttpExceptionFilter (global)
│   ├── interceptors/         # TransformInterceptor (global)
│   ├── dto/                  # PaginationDto + paginate() helper
│   ├── enums/                # BookingStatus
│   └── interfaces/           # ApiResponse, JwtPayload
├── config/
│   ├── app.config.ts
│   ├── jwt.config.ts
│   └── env.validation.ts     # Joi schema — app won't start without valid env
├── prisma/
│   ├── prisma.service.ts
│   └── prisma.module.ts      # @Global()
└── main.ts
```

---

## Technology Stack

| Technology | Purpose |
|---|---|
| **NestJS** | Application framework |
| **TypeScript** | Type-safe development |
| **PostgreSQL** | Primary database |
| **Prisma ORM** | Database access + migrations |
| **JWT + Passport** | Authentication |
| **bcrypt** | Password + refresh token hashing |
| **class-validator** | DTO validation |
| **class-transformer** | DTO transformation |
| **Joi** | Environment variable validation |
| **Helmet** | HTTP security headers |
| **compression** | gzip response compression |
| **@nestjs/throttler** | Rate limiting |
| **nestjs-pino** | Structured logging |
| **Swagger** | API documentation |
| **Jest** | Unit testing |
| **Docker** | Containerization |

---

## Installation

### Prerequisites
- Node.js >= 18
- npm >= 9
- PostgreSQL >= 14 (or Docker)

### Steps

```bash
# Clone the repository
git clone <repository-url>
cd booking-platform

# Install dependencies
npm install

# Generate Prisma client
npm run prisma:generate
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | Environment (`development`, `production`, `test`) |
| `PORT` | No | `3000` | HTTP port |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `JWT_SECRET` | **Yes** | — | JWT access token secret (min 32 chars) |
| `JWT_EXPIRES_IN` | No | `15m` | Access token expiry |
| `JWT_REFRESH_SECRET` | **Yes** | — | Refresh token secret (min 32 chars) |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token expiry |
| `BCRYPT_ROUNDS` | No | `12` | bcrypt cost factor |
| `THROTTLE_TTL` | No | `60000` | Rate limit window (ms) |
| `THROTTLE_LIMIT` | No | `60` | Max requests per window |

> ⚠️ The application **will refuse to start** if required environment variables are missing or invalid. This is enforced by Joi at bootstrap.

---

## Database Setup & Migrations

### Option 1: Docker (recommended)

```bash
# Start PostgreSQL only
docker-compose up postgres -d

# Run migrations
npm run prisma:migrate
```

### Option 2: Existing PostgreSQL

```bash
# Set DATABASE_URL in .env, then:
npm run prisma:migrate

# To apply migrations in production (non-interactive):
npm run prisma:migrate:prod
```

### Prisma Studio (GUI for database)

```bash
npm run prisma:studio
```

---

## Running Locally

```bash
# Development (hot reload)
npm run start:dev

# Production
npm run build
npm run start:prod
```

Application starts at: `http://localhost:3000`

Swagger docs: `http://localhost:3000/api/docs`

Health check: `http://localhost:3000/health`

---

## Docker Setup

### Full stack (API + PostgreSQL)

```bash
# Build and start everything
docker-compose up --build

# Run in background
docker-compose up -d

# Stop
docker-compose down

# Stop and remove volumes (wipe database)
docker-compose down -v
```

> **Note:** The API container waits for PostgreSQL to be healthy before starting (via `depends_on` with health check). Run `npm run prisma:migrate:prod` inside the container after first startup to apply migrations.

```bash
# Apply migrations inside running container
docker-compose exec api npx prisma migrate deploy
```

---

## Running Tests

```bash
# Run all unit tests
npm test

# Run with coverage report
npm run test:cov

# Watch mode
npm run test:watch
```

### Test Coverage

3 test suites | 35 tests:
- `auth.service.spec.ts` — register, login, logout, refresh (+ timing attack test)
- `services.service.spec.ts` — CRUD + ownership + deletion guard
- `bookings.service.spec.ts` — all 5 business rules + status transitions

---

## Swagger / API Documentation

Available at **`http://localhost:3000/api/docs`** (development only).

Features:
- Bearer token authentication support (click Authorize)
- Request/response examples for all endpoints
- Full DTO documentation with constraints
- Grouped by tag (Authentication, Services, Bookings)

---

## API Reference

All responses follow this envelope:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... },
  "timestamp": "2026-07-09T15:00:00.000Z"
}
```

Error responses:

```json
{
  "success": false,
  "message": "Booking date cannot be in the past.",
  "error": "Bad Request",
  "statusCode": 400,
  "timestamp": "2026-07-09T15:00:00.000Z",
  "path": "/api/v1/bookings"
}
```

### Authentication

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | Create account |
| POST | `/api/v1/auth/login` | Public | Login, get tokens |
| POST | `/api/v1/auth/refresh` | Refresh token | Rotate refresh token |
| POST | `/api/v1/auth/logout` | JWT | Invalidate session |

### Services

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/services` | Public | List (paginated + search) |
| GET | `/api/v1/services/:id` | Public | Get by ID |
| POST | `/api/v1/services` | JWT | Create service |
| PATCH | `/api/v1/services/:id` | JWT (owner) | Update service |
| DELETE | `/api/v1/services/:id` | JWT (owner) | Delete service |

**Query params for GET /services:**
- `?page=1&limit=10` — pagination
- `?search=massage` — title search
- `?isActive=true` — filter by active status

### Bookings

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/bookings` | Public | Create booking |
| GET | `/api/v1/bookings` | Public | List (paginated + filter) |
| GET | `/api/v1/bookings/:id` | Public | Get by ID |
| PATCH | `/api/v1/bookings/:id/status` | JWT | Update status |
| PATCH | `/api/v1/bookings/:id/cancel` | Public | Cancel booking |

**Query params for GET /bookings:**
- `?page=1&limit=10` — pagination
- `?status=PENDING` — filter by status
- `?date=2026-07-15` — filter by date
- `?serviceId=<uuid>` — filter by service
- `?search=Jane` — search customer name/email/phone
- `?sortBy=bookingDate&sortOrder=asc` — sorting

---

## Design Decisions

### 1. Global JWT Guard (opt-out auth)
Rather than decorating every protected route with a guard, the `JwtAuthGuard` is applied globally. Public routes use `@Public()` to opt out. This is a **secure-by-default** pattern — you cannot accidentally forget to protect a new route.

### 2. Refresh Token Hashing
Refresh tokens are **stored as bcrypt hashes**, never plaintext. If the database is compromised, attackers cannot use the stored values. This mirrors how passwords are stored.

### 3. Refresh Token Rotation
Each refresh invalidates the old token and issues a new pair. If an attacker attempts to reuse a token, the mismatch is detected, all sessions for that user are invalidated, and an alert is logged.

### 4. Constant-Time Password Comparison
Even when a user's email is not found, the login path still runs `bcrypt.compare()` against a dummy hash. This prevents **timing-based user enumeration** attacks.

### 5. bookingTime as String (not TIME column)
Storing time as `HH:MM` string avoids PostgreSQL `TIME WITH TIME ZONE` edge cases when mixing timezones. All comparisons are string-based and unambiguous.

### 6. Service Ownership Enforcement
Only the user who created a service can modify or delete it. This prevents horizontal privilege escalation in a multi-tenant setup.

### 7. Hard Delete with Active Booking Guard
Services are hard-deleted (not soft-deleted) but only if they have no non-cancelled bookings. This protects referential integrity while keeping the database clean.

### 8. Prisma `$transaction` for Paginated Queries
Count and data queries for paginated lists are wrapped in a single Prisma transaction, guaranteeing consistent results even under concurrent writes.

### 9. Joi Validation at Startup
The app refuses to boot with missing or malformed environment variables. This catches configuration errors before they manifest as mysterious runtime bugs.

### 10. ValidationPipe with `whitelist: true`
Unknown properties are stripped from all request bodies. This prevents property injection attacks and keeps the API contract strict.

---

## Business Rules

| Rule | Where Enforced |
|---|---|
| Service must exist for a booking | `BookingsService.create()` |
| Service must be active (`isActive: true`) | `BookingsService.create()` |
| Booking date cannot be in the past | `BookingsService.assertBookingDateTimeIsValid()` |
| Booking time cannot be in the past (today) | `BookingsService.assertBookingDateTimeIsValid()` |
| Duplicate slot prevention (same service, date, time) | DB unique constraint + explicit pre-check |
| Cancelled → Completed transition blocked | `BookingsService.updateStatus()` via `BLOCKED_TRANSITIONS` map |
| Same status transition blocked | `BookingsService.updateStatus()` |
| Cannot cancel a completed booking | `BookingsService.cancel()` |
| Only service owner can update/delete | `ServicesService.assertOwnership()` |
| Cannot delete service with active bookings | `ServicesService.remove()` |
| Duration must be positive | `CreateServiceDto` validation |
| Price must be positive | `CreateServiceDto` validation |

---

## Future Improvements

1. **Email notifications** — send confirmation emails on booking creation/status change (using `@nestjs-modules/mailer`)
2. **Role-based access control (RBAC)** — Admin vs Provider vs Customer roles
3. **Service categories** — group services by category with category filtering
4. **Recurring bookings** — weekly/daily booking templates
5. **Soft delete for services** — audit trail instead of hard delete
6. **Redis caching** — cache paginated service listings with cache invalidation on mutation
7. **E2E tests** — Supertest-based end-to-end test suite against a test database
8. **CI/CD pipeline** — GitHub Actions with automated testing, linting, and Docker image push
9. **OpenTelemetry** — distributed tracing for production observability
10. **Webhook events** — notify external systems on booking status changes
11. **Availability calendar** — query available time slots for a service on a given date
12. **Payment integration** — Stripe checkout for paid bookings

# StockPilot — Multi-Department Inventory Management System

A production-grade inventory management platform with **strict server-enforced department isolation**, RBAC (Super Admin / Department Manager / Department User), and full audit trails.

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS + shadcn-style UI + TanStack Query + Zustand + Recharts |
| Backend | Node.js + Express + Prisma ORM |
| Database | PostgreSQL 16 |
| Tests | Vitest + Supertest (API) |

## Monorepo layout

```
Inventory-managment/
├── apps/
│   ├── api/          # Express + Prisma REST API (port 4000)
│   └── web/          # Next.js frontend (port 3000)
├── scripts/
│   └── setup-db.sh   # one-shot PostgreSQL role + database creation
└── package.json      # npm workspaces root
```

## Features

- **Department isolation**: `departmentId` is always resolved from the JWT on the server, never trusted from the client. Super Admins are organization-wide; managers and users are strictly scoped to their department (403 on cross-department access).
- **RBAC**: Super Admin (departments, users, reports, audit logs, global visibility), Department Manager (approves requests/transfers, manages department inventory), Department User (creates requests, views department data).
- **Inventory**: items, stock in/out/adjust movements with full transaction history, low-stock alerts, categories, locations, suppliers, assets (assign/return/maintain).
- **Workflows**: stock requests (draft → pending → approved/rejected → fulfilled) and inter-department transfers (pending → approved → received; partial transfers create new items in the destination department; SKU uniqueness is composite `[departmentId, sku]`).
- **Reports**: 12 report types (inventory summary, valuation, stock movement, low stock, purchases, suppliers, assets, user activity, department performance, …) with CSV export and print.
- **Observability**: immutable audit logs, in-app notifications, request logging with IP.

## Getting started

### Prerequisites

- Node.js 20+ (tested on 24), npm 11+
- PostgreSQL 16 running locally

### 1. Database

Run once (requires a postgres superuser — `sudo` prompts for your password):

```bash
bash scripts/setup-db.sh
```

or manually:

```bash
sudo -u postgres psql \
  -c "CREATE ROLE ims WITH LOGIN PASSWORD 'ims_dev_password_2026';" \
  -c "CREATE DATABASE ims_db OWNER ims;"
```

### 2. Install

```bash
npm install
```

### 3. Configure env

```bash
cp apps/api/.env.example apps/api/.env       # DB URL, JWT secret, ports
cp apps/web/.env.example apps/web/.env.local # (optional) NEXT_PUBLIC_API_URL
```

### 4. Create schema and seed

```bash
npm run db:setup -w @ims/api   # prisma db push + destructive seed (demo data)
```

### 5. Run

```bash
npm run dev:api    # API on http://localhost:4000
npm run dev:web    # web on http://localhost:3000
```

### Demo accounts

Password for every account: `Password123!`

| Email | Role | Scope |
| --- | --- | --- |
| `admin@example.com` | Super Admin | All departments |
| `it.manager@example.com` / `it.user@example.com` | Manager / User | IT |
| `hr.manager@example.com` / `hr.user@example.com` | Manager / User | HR |
| `fin.manager@example.com` / `fin.user@example.com` | Manager / User | Finance |
| `ops.manager@example.com` / `ops.user@example.com` | Manager / User | Operations |
| `mnt.manager@example.com` / `mnt.user@example.com` | Manager / User | Maintenance |
| `sto.manager@example.com` / `sto.user@example.com` | Manager / User | Store |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev:api` | API dev server (tsx watch) |
| `npm run dev:web` | Web dev server |
| `npm test` | Unit + integration tests (integration auto-skips if the DB is unreachable) |
| `npm run db:setup` | `prisma db push` + seed |
| `npm run build` | Type-check + build API, then production build of web |

## Testing

- **Unit tests** (no DB): JWT sign/verify, RBAC middleware, department scope resolution, validation middleware, error → HTTP mapping, pagination helpers.
- **Integration tests** (require seeded DB): login flows, cross-department 403s, inventory CRUD + movements + duplicate SKU rules, request workflow, transfer workflow.

After seeding, run the integration suite to verify the full API:

```bash
npm test
```

## API overview

- `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/change-password`
- `GET|POST /api/inventory` · `POST /api/inventory/:id/stock-in|stock-out|adjust`
- `GET|POST /api/requests` · `POST /api/requests/:id/submit|approve|reject|fulfill|cancel`
- `GET|POST /api/transfers` · `POST /api/transfers/:id/approve|reject|receive`
- `GET|POST /api/assets` · `POST /api/assets/:id/assign|return|maintenance`
- `GET|POST /api/categories|locations|suppliers` (CRUD + status toggles)
- `GET /api/reports?type=...` · `GET /api/reports/export.csv`
- `GET /api/audit-logs` · `GET /api/notifications`
- `GET|POST|PUT|PATCH /api/departments` and `/api/users` (Super Admin)

## Security notes

- Passwords hashed with bcrypt; JWT with 8h expiry; login rate-limited (50/15min).
- Helmet + CORS whitelist; request body limit 1mb.
- `JWT_SECRET` in `.env` must be replaced with a strong value in any real deployment.
- Change the `ims` database password from the dev default before production.

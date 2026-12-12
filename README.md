# Atlas Catalog

Industry product catalog and configurator. Atlas Catalog stores hierarchical product data, generates meaningful identifiers from filled fields, evaluates nested forms, and publishes product details for public and authenticated readers.

## Run locally

Requirements: Node.js 20 or newer, pnpm, and Docker.

```bash
pnpm install
pnpm approve-builds --all --yes
docker compose up -d
pnpm build:packages
pnpm --filter @atlas/api prisma:generate
pnpm --filter @atlas/api prisma:migrate
pnpm db:seed
pnpm dev
```

Copy `apps/api/.env` from `.env.example` before starting the API if that file is missing. The local database URL is `postgresql://atlas:atlas@localhost:5432/atlas?schema=public`.

| App | URL |
| --- | --- |
| Public catalog | http://localhost:3000/c/northline |
| Admin panel | http://localhost:3001/login |
| API | http://localhost:4000/api/v1/health |

## Demo accounts

Tenant `northline`. Password for every demo user: `Northline-Demo-12`.

| Email | Role |
| --- | --- |
| owner@northline.example | Tenant owner |
| admin@northline.example | Catalog administrator |
| editor@northline.example | Product editor |
| reviewer@northline.example | Reviewer |
| customer@northline.example | Customer user |

The seeded NLX Rail Switch publishes as commercial name `NLX20-4TX-EEC-HL`, order code `NLX20-04009999-TTCX99NLSESXX.X.XX`, and part number `810170034`.

## What is included

- Shared schema, form, calculation, identifier, and detail-projection engines
- NestJS API with JWT sessions, rotating refresh cookies, role permissions, and `atl_live_` access tokens
- Admin panel for catalogs, schemas, products, media, users, tokens, audit, and settings
- Public catalog with category browsing, search, configuration, identifier explode, details, downloads, accessories, compare, and share links

## Product flow

Company data isolation, login paths, data filling paths, and demo product detail paths are described in [docs/20-product-flow.md](docs/20-product-flow.md).

## Planning documents

Architecture and product decisions remain in `docs/`. The open decisions in `docs/16-open-decisions.md` were implemented with their proposed defaults.

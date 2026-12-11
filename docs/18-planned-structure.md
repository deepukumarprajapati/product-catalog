# Planned repository structure

This layout is the intended structure for implementation. The current repository contains planning documents only.

```text
product-catalog/
  AGENTS.md
  README.md
  docs/
  apps/
    api/
    admin/
    web/
  packages/
    schema/
    form-engine/
    calc-engine/
    identity-engine/
    detail-projection/
    shared/
    ui/
  prisma/ or apps/api/prisma/
  docker-compose.yml
  package.json
  pnpm-workspace.yaml
```

## Applications

| Path | Role |
| --- | --- |
| `apps/api` | HTTP API, authorization, persistence, jobs, and engine orchestration |
| `apps/admin` | Operator panel |
| `apps/web` | Public and customer catalog |

## Packages

| Path | Role |
| --- | --- |
| `packages/schema` | Schema types and definition validation |
| `packages/form-engine` | Value normalization, paths, and form validation |
| `packages/calc-engine` | Conditions, constraints, and formulas |
| `packages/identity-engine` | Identifier generation and explode |
| `packages/detail-projection` | Detail model for pages and documents |
| `packages/shared` | Shared API types, permission names, and error codes |
| `packages/ui` | Shared form renderer and display components |

## API module layout

```text
apps/api/src/
  auth/
  access/
  tenants/
  catalogs/
  categories/
  families/
  schemas/
  products/
  evaluation/
  identifiers/
  media/
  search/
  publication/
  imports/
  exports/
  documents/
  audit/
  jobs/
  health/
```

## Admin route layout

```text
/login
/dashboard
/catalogs
/catalogs/:id/categories
/families/:id
/families/:id/schema
/families/:id/identifiers
/products
/products/:id
/media
/imports
/exports
/users
/tokens
/audit
/settings
```

## Catalog route layout

```text
/c/:catalogSlug
/c/:catalogSlug/search
/c/:catalogSlug/compare
/c/:catalogSlug/:categorySlug
/c/:catalogSlug/p/:productSlug
/c/:catalogSlug/id/:identifier
/c/:catalogSlug/s/:shareCode
/login
```

## Environment values expected later

- Database URL
- Redis URL
- Object storage endpoint, bucket, and credentials
- Access token signing secret
- Refresh token configuration
- Public catalog and admin origins
- File size limits
- Seed enablement flag for local environments

Secrets stay in environment configuration and out of source control.

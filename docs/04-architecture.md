# Architecture

## System context

```mermaid
flowchart LR
  Buyer[Buyer or customer]
  Editor[Catalog operator]
  Integrator[Partner system]
  Admin[Admin panel]
  Web[Public catalog]
  API[Atlas API]
  Engine[Schema, evaluation, and identifier engines]
  DB[(PostgreSQL)]
  Cache[(Redis)]
  Files[(Object storage)]

  Buyer --> Web
  Editor --> Admin
  Integrator --> API
  Web --> API
  Admin --> API
  API --> Engine
  API --> DB
  API --> Cache
  API --> Files
```

Atlas Catalog is an API-centered web platform. The admin panel and public catalog are first-party clients. External systems use the same API with access tokens.

## Proposed technology baseline

These choices are the implementation baseline unless `docs/16-open-decisions.md` is changed.

| Area | Choice | Reason |
| --- | --- | --- |
| Language | TypeScript | Shared schema types across API and both frontends |
| Repository | pnpm workspace monorepo | Shared engines without duplicating rules |
| API | NestJS | Modular services, guards, validation, and background jobs |
| Database | PostgreSQL | Relational catalog data plus JSONB for dynamic values |
| ORM | Prisma | Typed access, migrations, and tenant-scoped queries |
| Cache and jobs | Redis and BullMQ | Sessions, rate limits, evaluation cache, imports, datasheets |
| Files | S3-compatible object storage | Media, documents, exports, generated datasheets |
| Admin | Next.js | Authenticated operator application |
| Public catalog | Next.js | Product URLs, server rendering, and catalog navigation |
| UI | React | Shared form renderer for admin entry, preview, and configuration |
| Auth tokens | JWT access tokens plus opaque refresh tokens | Browser sessions and API verification |
| Passwords | Argon2id | Password storage |
| Search | PostgreSQL full-text search and attribute indexes in the first release | Enough for launch without a second search cluster |
| PDF | Server-side datasheet generation from the detail projection | One source for on-screen details and documents |

Local development uses PostgreSQL, Redis, and local file storage through Docker Compose. Production uses managed equivalents of the same services.

## Runtime modules

```mermaid
flowchart TB
  subgraph clients [Clients]
    AdminUI[Admin panel]
    CatalogUI[Public catalog]
    ExtAPI[Token clients]
  end

  subgraph api [API]
    Auth[Auth and token module]
    Access[Authorization module]
    Catalog[Catalog module]
    Schema[Schema module]
    Records[Record module]
    Eval[Evaluation module]
    Identity[Identifier module]
    Publish[Publication module]
    Media[Media module]
    Search[Search module]
    Docs[Document module]
    Audit[Audit module]
    Jobs[Job module]
  end

  AdminUI --> Auth
  CatalogUI --> Auth
  ExtAPI --> Auth
  Auth --> Access
  Access --> Catalog
  Access --> Schema
  Access --> Records
  Records --> Eval
  Eval --> Identity
  Records --> Publish
  Records --> Media
  Catalog --> Search
  Records --> Docs
  Schema --> Audit
  Records --> Audit
  Auth --> Audit
  Docs --> Jobs
  Search --> Jobs
```

## Shared engines

Three engines live in shared packages and run on the server as the authority. The admin preview and public configurator may run the same pure functions for immediate feedback, then confirm with the server before save, share, or datasheet generation.

| Package | Responsibility |
| --- | --- |
| `packages/schema` | Schema types, field path rules, version compatibility, and schema validation |
| `packages/form-engine` | Value shape, defaults, visibility, validation, and nested path access |
| `packages/calc-engine` | Conditions, constraints, formulas, dependency order, and calculated values |
| `packages/identity-engine` | Identifier generation, partial codes, explode, and uniqueness keys |
| `packages/detail-projection` | Detail layout evaluation for pages, compare, export, and datasheets |
| `packages/shared` | API types, permission names, and error codes |

Client-side evaluation is an optimization. Persisted identifiers, published details, and access filtering always come from the server result.

## Request flow for a configuration change

```mermaid
sequenceDiagram
  participant UI as Configurator
  participant API as Atlas API
  participant Auth as Access control
  participant Eval as Evaluation engine
  participant ID as Identifier engine
  participant Detail as Detail projection

  UI->>API: POST configuration evaluation with current values
  API->>Auth: Resolve caller, tenant, catalog, and field visibility
  Auth-->>API: Allowed schema and visible fields
  API->>Eval: Validate, apply conditions, constraints, and formulas
  Eval->>ID: Generate identifiers from filled values
  ID-->>Eval: Commercial name, order code, part number state
  Eval->>Detail: Project visible detail sections
  Detail-->>API: Evaluation result
  API-->>UI: Identifiers, field states, errors, and details
```

The evaluation endpoint is read-only with respect to catalog publication. Saving a configuration instance is a separate write, allowed for signed-in users when the tenant enables saved configurations. Public visitors can evaluate and share a configuration without creating an account.

## Tenancy model

The platform hosts many tenants.

- A tenant is an organization using Atlas Catalog.
- Every business table carries `tenant_id`.
- The authenticated principal determines the tenant. Public catalog requests resolve the tenant from the catalog host or public catalog key.
- File object keys include the tenant ID.
- Search documents include the tenant ID and are filtered before results return.
- Platform operators use a separate operator role and cannot browse tenant drafts through public endpoints.

A tenant can run one company catalog at launch. The data model still isolates tenants so the same deployment can serve multiple customers.

## Data architecture summary

Relational tables hold identity, access, catalog structure, schema metadata, publication state, relations, and indexes.

Dynamic product values live in JSONB documents keyed by schema field paths. Scalar values that lists and filters need are also written to an attribute index when the record is saved.

Schema definitions are JSON documents with a normalized field index for permission checks and list configuration.

Details are in `docs/05-domain-model.md` and `docs/12-data-and-storage.md`.

## Schema and record lifecycle

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> InReview: submit
  InReview --> Draft: return
  InReview --> Published: approve and publish
  Published --> Draft: create next draft from published version
  Published --> Archived: archive
  Draft --> Archived: archive
  Archived --> Draft: restore as draft
```

Publishing a schema creates an immutable schema version. Publishing a product stores a published snapshot of values, identifiers, media references, and the detail projection inputs. Public reads use the published snapshot. Editors continue to work on the draft.

## Access architecture

Authentication produces a principal:

- Anonymous public visitor
- Signed-in user
- Customer user
- API token principal
- Platform operator

Authorization evaluates:

1. Tenant match
2. Token or session validity
3. Permission for the action
4. Catalog scope
5. Record publication state
6. Field visibility for that principal

The API filters response fields after evaluation so internal values never reach a public payload.

Full rules are in `docs/08-auth-and-access-control.md`.

## API style

- HTTPS JSON API under `/api/v1`
- Resource-oriented endpoints
- Session cookies or bearer tokens for browsers
- Bearer access tokens for integrations
- Consistent error body with code, message, and field errors
- Pagination with cursor or page parameters, chosen once during implementation and kept consistent
- Idempotency key support for create operations used by imports and integrations

The contract outline is in `docs/09-api-design.md`.

## Frontend architecture

The admin panel contains workspace navigation, schema design, record editing, publication, and access management.

The public catalog contains category navigation, listings, search, product pages, configuration, compare, and datasheet download.

Both applications use one schema-driven form renderer. Admin mode exposes editing controls. Catalog mode exposes configuration controls and respects read-only calculated fields. Display mode renders the detail projection.

Details are in `docs/10-admin-panel.md` and `docs/11-frontend-catalog.md`.

## Background work

Jobs run outside the request path:

- Import processing
- Export generation
- Datasheet generation
- Search reindex
- Schema migration of draft records
- Expired token cleanup
- Audit retention tasks

A job carries tenant ID, actor ID, and a correlation ID. Job results are visible in the admin panel.

## Performance budget

| Operation | Target |
| --- | --- |
| Category tree for a published catalog | Under 300 ms server time for typical catalogs |
| Product detail read | Under 400 ms server time when the published snapshot is available |
| Configuration evaluation | Under 250 ms server time for a schema within the supported complexity limits |
| Admin record save | Under 800 ms server time excluding large file upload |
| Search | Under 500 ms server time for the first result page |

Supported schema complexity for the first release:

- Maximum nesting depth: 5
- Maximum fields in one schema, including nested definitions: 500
- Maximum items in one repeatable group: 100
- Maximum rows in one table: 200
- Maximum formula dependency depth: 20

The API rejects schemas and payloads that exceed these limits with a clear error.

## Deployment shape

```mermaid
flowchart LR
  Users[Browsers and API clients]
  Edge[HTTPS reverse proxy]
  WebApp[Catalog web]
  AdminApp[Admin web]
  ApiApp[API service]
  Worker[Background worker]
  PG[(PostgreSQL)]
  RD[(Redis)]
  OBJ[(Object storage)]

  Users --> Edge
  Edge --> WebApp
  Edge --> AdminApp
  Edge --> ApiApp
  ApiApp --> PG
  ApiApp --> RD
  ApiApp --> OBJ
  Worker --> PG
  Worker --> RD
  Worker --> OBJ
```

The first production deployment can run the catalog web, admin web, API, and worker as separate processes behind one HTTPS entry point. Configuration comes from environment variables. Secrets stay in the deployment environment.

## Observability

- Request ID on every API response
- Structured application logs
- Audit log for security and catalog changes
- Health endpoints for API, database, Redis, and storage
- Job failure records visible to tenant administrators when the failure belongs to their tenant

## Architecture decisions

| Decision | Choice |
| --- | --- |
| Product data model | Relational catalog core plus versioned JSON schemas and JSONB values |
| Rule execution | Server-authoritative evaluation with shared pure engines |
| Identifier authority | Generated and stored by the identifier engine |
| Public reads | Published snapshots filtered by access rules |
| Admin writes | Draft records, then publication |
| Integration access | Scoped bearer tokens |
| First search implementation | PostgreSQL indexes |
| Demo content | Original Northline data |

## Implementation boundary

This document defines the system to build later. It does not create application modules, packages, or services.

# Implementation plan

Implementation starts only after the user approves this plan and confirms or accepts the defaults in `docs/16-open-decisions.md`.

Each phase produces working software, tests for the phase, and a short note of what was verified.

## Phase 0 — Plan approval

Status: current stage.

Deliverables already prepared:

- Product vision and requirements
- Reference analysis
- Architecture and domain model
- Form, identity, access, API, admin, and catalog designs
- Acceptance criteria and open decisions

Exit: user approval to begin implementation.

## Phase 1 — Foundation

Goal: a runnable monorepo with API, database, and local services.

Work:

- Create the workspace described in `docs/18-planned-structure.md`
- Add Docker Compose for PostgreSQL, Redis, and local object storage
- Add API application skeleton, configuration loading, health endpoints, and request IDs
- Add database migrations for tenancy, users, roles, sessions, and audit
- Add shared error format and logging
- Add seed command for a local tenant and owner account

Exit: API starts locally, health checks pass, and migrations apply cleanly.

## Phase 2 — Authentication and access control

Goal: token-based authentication and permission checks.

Work:

- Login, refresh rotation, logout, invite acceptance, and password reset
- Role and permission model
- Authorization guards and tenant scoping
- Access token creation, hashing, scopes, expiry, and revocation
- User, role, and token administration APIs
- Rate limits for login and token use
- Tests for login, revocation, permission denial, token scopes, and tenant isolation

Exit: protected endpoints reject anonymous callers, and tokens can access only granted scopes.

## Phase 3 — Catalog structure

Goal: catalogs, categories, families, and labels.

Work:

- Catalog CRUD and visibility settings
- Category tree create, move, reorder, and archive
- Family records
- Classification labels
- Caller-visible category counts
- Admin APIs for structure management

Exit: a tenant can build a category tree and attach families to categories.

## Phase 4 — Dynamic schema engine

Goal: versioned schemas that can describe any supported product form.

Work:

- Schema document types and validation
- Field types, nested groups, repeaters, and tables
- Field path index
- Schema draft save, validate, and publish
- Depth and size limits
- Tests for nested paths, repeaters containing nested forms, and invalid definitions

Exit: a family can publish a schema with nested and repeated structures.

## Phase 5 — Product records and form evaluation

Goal: store product values and evaluate forms.

Work:

- Product and revision persistence
- Draft save with server validation
- Value normalization
- Visibility, required rules, and field errors by path
- Attribute index updates
- Media upload and attachment
- Relations and documents
- Tests for nested values, add-more item payloads, table rows, and validation errors

Exit: an editor API can save a complex product draft and retrieve field-level errors.

## Phase 6 — Calculation, constraints, and identifiers

Goal: live recalculation and meaningful product IDs.

Work:

- Formula parser and evaluator
- Dependency ordering and cycle rejection
- Constraint rules and option disabling
- Identifier schemes: segments, templates, expressions, sequences, and maps
- Partial identifiers, uniqueness, override, and explode
- Detail projection
- Evaluation, explode, and reset endpoints
- Tests using the demo scenario values

Exit: demo configuration values produce the expected identifiers, disabled options, and calculated details.

## Phase 7 — Publication and discovery

Goal: published catalog reads, search, compare, and share.

Work:

- Review and publish flow
- Published snapshots
- Public catalog filtering
- Search and attribute filters
- Compare
- Configuration shares
- Datasheet generation
- Public media access

Exit: published products can be listed, searched, opened, compared, shared, and downloaded as datasheets, while drafts stay hidden.

## Phase 8 — Admin panel

Goal: operators can manage the catalog through the browser.

Work:

- Login and permission-aware navigation
- Catalog, category, and family screens
- Schema designer with nested forms, repeaters, tables, rules, and preview
- Identifier scheme editor and test tools
- Product editor with the dynamic form renderer
- Media library
- Review and publish actions
- User, role, and token screens
- Import and export screens
- Audit view

Exit: an administrator can create the demo family, enter data, publish it, and manage access without using raw API calls.

## Phase 9 — Public catalog frontend

Goal: buyers can browse and inspect products.

Work:

- Catalog home, category tree, and listings
- Search and filters
- Product page with Configure, Details, Downloads, and Accessories
- Live configuration updates for identifiers and details
- Identifier entry and explode
- Share, compare, and datasheet actions
- Desktop and mobile layouts
- Empty and not-found states
- Customer sign-in for non-public catalogs

Exit: the demo catalog can be browsed and configured from the public frontend.

## Phase 10 — Import, export, and operational readiness

Goal: catalog data can be loaded and maintained in volume.

Work:

- CSV, XLSX, and JSON import with row errors
- Export of permitted catalog data
- Job status in admin
- Seed of the demo scenario
- Backup notes and restore check
- Launch security checklist from `docs/13-security-and-compliance.md`

Exit: the demo catalog can be recreated from seed or import, and operational checks are documented.

## Phase 11 — Market launch hardening

Goal: prepare the product for first customers.

Work:

- Production configuration and deployment process
- Tenant onboarding path for a first customer
- Branding settings
- Error monitoring
- Performance check against the architecture budget
- Accessibility pass on catalog and admin login flows
- Setup documentation for operators

Exit: a new tenant can be created, loaded with catalog data, and published for buyers.

## Suggested build sequence inside a phase

1. Data model and migrations
2. Domain logic and tests
3. API endpoints and authorization tests
4. Admin or catalog screens when the phase includes UI
5. Verification against acceptance criteria

## Verification expectation

UI phases require browser verification of the changed flows, including permission differences and empty states.

Engine phases require automated tests for the rules they introduce.

## What this plan does not include yet

- Billing
- Quote workflow beyond a reserved inquiry model
- SSO
- Dedicated search cluster
- Native mobile applications

## First implementation request

When implementation is requested, start with Phase 1 unless the user names a different approved starting point. Do not skip authentication before exposing catalog writes.

# Agent instructions

This repository is Atlas Catalog, an industry product catalog and configurator.

## Stage

Application code is implemented. Keep changes aligned with the architecture and domain language in `docs/`.

## Read order

1. `docs/00-ai-brief.md`
2. `docs/01-product-vision.md`
3. `docs/04-architecture.md`
4. The document that matches the task

## Implementation rules

- Keep the dynamic form engine, identifier engine, and calculation engine as shared domain modules used by the API, admin panel, and public catalog.
- Enforce tenant isolation and permission checks on the server for every data path.
- Store secrets outside source control.
- Add tests for identifier generation, form validation, constraint evaluation, and access control when those behaviors change.
- Update the relevant planning document when an approved decision changes the design.

## Product name

The working product name is **Atlas Catalog**.

## Local apps

- API: `apps/api` on port 4000
- Public catalog: `apps/web` on port 3000
- Admin panel: `apps/admin` on port 3001
- Shared engines: `packages/schema`, `packages/form-engine`, `packages/calc-engine`, `packages/identity-engine`, `packages/detail-projection`, `packages/ui`

# AI brief

This file is the entry point for later AI sessions that implement Atlas Catalog.

## What to build

Atlas Catalog is a market-ready industry product information and configuration platform.

It lets a company:

- Model any product family with a dynamic schema.
- Capture product data through nested forms, tables, repeatable groups, media, and calculated fields.
- Generate meaningful product identifiers from filled values.
- Recalculate product details, constraints, and identifiers as values change.
- Publish a browsable catalog where buyers inspect configured products.
- Control who can read or change data through accounts, roles, and access tokens.

The reference experience is the Belden Global Catalog configurator, including product `BRS20-4TX-EEC-HL`. The product being built is an original platform. Demo content must use original names and data.

## Current stage

The repository contains the plan and architecture. Implementation starts only when the user asks for it.

## Source of truth

When documents overlap, use this order:

1. An explicit user instruction in the current conversation
2. Confirmed decisions in `docs/16-open-decisions.md`
3. `docs/04-architecture.md`
4. The domain documents for forms, identity, access, API, admin, and catalog
5. `docs/14-implementation-plan.md`

## Design principles

- Schema first. Product structure lives in versioned definitions, not in hardcoded screens.
- One evaluation pipeline. Validation, visibility, constraints, calculations, identifiers, and detail projection run through the same server-side engine.
- API first. Admin and public catalog are clients of the same API.
- Tenant safe. Every business record belongs to a tenant, and queries always scope to that tenant.
- Permission safe. Authentication identifies the caller. Authorization decides which catalogs, records, fields, and actions are visible.
- Publish safely. Draft schema and product changes stay invisible to public and catalog tokens until published.
- Explainable identifiers. Every generated identifier can be traced to the scheme version and the values that produced it.
- Industry data survives change. Schema versions are immutable after publish, and stored values keep the schema version that created them.

## Domain modules

| Module | Responsibility |
| --- | --- |
| Identity and access | Users, sessions, roles, permissions, API tokens, field and record visibility |
| Tenancy | Organizations, memberships, branding, locale, region settings |
| Catalog structure | Catalogs, category trees, families, classification labels |
| Schema engine | Field definitions, nested forms, repeaters, layouts, schema versions |
| Record engine | Product records, configuration instances, values, media, relations |
| Evaluation engine | Validation, conditions, constraints, formulas, calculated attributes |
| Identifier engine | Segment schemes, templates, commercial aliases, explode, sequences |
| Publication | Draft, review, publish, archive, version history |
| Discovery | Search, facets, lists, compare, share links |
| Documents | Datasheets, downloads, exports |
| Audit | Change history for schema, records, access, and tokens |

## Implementation order

Follow `docs/14-implementation-plan.md`. Finish a phase against `docs/15-acceptance-criteria.md` before starting the next phase, unless the user asks for a different sequence.

## Out of scope until requested

- Payment and billing
- Full ERP synchronization
- Native mobile apps
- Copying reference-site branding, text, images, or proprietary option tables into product assets

## Demo proof

Use `docs/19-demo-scenario.md` as the canonical example for configurator behavior, identifier meaning, nested data, and calculated details.

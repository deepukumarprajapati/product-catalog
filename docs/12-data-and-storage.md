# Data and storage

## Stores

| Store | Holds |
| --- | --- |
| PostgreSQL | Tenants, users, access, catalogs, schemas, products, indexes, jobs, audit |
| Redis | Rate limits, short permission cache, job queues, evaluation cache keys |
| Object storage | Uploaded media, documents, import files, export files, generated datasheets |

## Relational core

The database is the system of record.

Suggested table groups:

- Tenancy: tenants, users, memberships, roles, role_permissions, membership_roles, customer_groups, customer_group_members
- Sessions and tokens: sessions, refresh_tokens, access_tokens
- Catalog: catalogs, categories, classification_labels, product_labels, product_families
- Schema: schema_versions, schema_field_index, identifier_schemes, lookup_tables
- Products: products, product_revisions, product_identifiers, product_relations, product_media_links
- Assets: media_assets, document_assets
- Sharing and inquiry: configuration_shares, inquiries
- Workflow: review_tasks, publication_events
- Operations: jobs, audit_events

Every tenant-owned table includes `tenant_id`. Foreign keys stay inside the same tenant. Application queries always include tenant scope. PostgreSQL row-level security is added as a second barrier before production launch.

## Dynamic values

`product_revisions.values` stores the value document as JSONB.

`product_revisions.computed` stores calculated values, identifier snapshots, completion state, and detail inputs produced by evaluation.

The JSON document is validated against the schema version before it is stored. The database does not need a column per product attribute.

## Attribute index

Filter, sort, and some list operations use `product_attribute_index`.

| Column | Purpose |
| --- | --- |
| tenant_id | Isolation |
| product_id | Product |
| revision_id | Revision that produced the index row |
| publication | draft or published |
| path | Field path |
| value_text | Normalized text |
| value_number | Numeric value |
| value_bool | Boolean value |
| value_date | Date value |

Only fields marked filterable, and scalar list or sort fields, are indexed. Nested repeated values are indexed only when the schema defines a scalar projection for that path.

Published reads query the published index rows. Admin draft filters query draft index rows.

## Field index

`schema_field_index` is rebuilt when a schema draft is saved or published. Authorization, list configuration, and import mapping read this index.

## Identifiers

`product_identifiers` stores one row per identifier kind per revision.

Indexes:

- Unique normalized value within the scheme uniqueness scope for active products
- Lookup by tenant, kind, and normalized value
- Lookup by product and revision

The uniqueness constraint is enforced in the database as well as in the identifier service.

## Category tree

Categories store `parent_id` and `sort_order`. A materialized path or closure table is added if tree reads need it for large catalogs. The first implementation can use recursive queries for moderate trees and cache the published public tree in Redis.

Counts are calculated from published products visible to the caller. Public count caches are keyed by catalog, category, locale, and visibility audience, and invalidated on publication or archive.

## Publication snapshots

Publishing copies the evaluated draft into a published revision and points `products.published_revision_id` at it. Public detail reads use that revision and do not read unpublished draft values.

Search documents and attribute indexes are updated for the published revision in the same publication transaction where practical, and completed by a job if reindex work is large.

## Search

The first release uses PostgreSQL full-text search over:

- Primary identifier and other identifiers
- Product name and description
- Searchable text values
- Family and category names

Search rows are tenant-scoped and filtered by publication and caller visibility. A later release can move search to a dedicated engine without changing the public search API.

## Files

Object keys follow:

```text
tenants/{tenantId}/assets/{assetId}/{filename}
tenants/{tenantId}/imports/{jobId}/{filename}
tenants/{tenantId}/exports/{jobId}/{filename}
tenants/{tenantId}/datasheets/{productId}/{revisionId}/{audience}.pdf
```

Uploads are written to storage only after type and size checks. Database rows store metadata and the storage key.

Allowed first-release types:

| Use | Types |
| --- | --- |
| Images | JPEG, PNG, WebP |
| Documents | PDF, and common office documents if the tenant enables them |
| Imports | CSV, XLSX, JSON |

Maximum sizes are configuration values. The initial defaults are 10 MB for images, 25 MB for documents, and 20 MB for imports.

Generated image variants can be created for catalog thumbnails and gallery display.

## Cache

Redis may cache:

- Published category trees
- Published product detail payloads keyed by product, revision, audience, and locale
- Rate limit counters
- Short-lived permission snapshots

Cache entries include tenant ID. Publication, archive, permission change, and branding change invalidate the affected keys.

Evaluation results for identical published configuration values may be cached briefly. Draft evaluation is not served from a public cache.

## Jobs

Job records store type, tenant, actor, status, progress, error summary, and result file key.

Import jobs keep row-level errors with source row number and field path.

## Migrations

Database changes use versioned migrations. Schema definition format has its own `schemaFormat` number so product schemas can evolve separately from table migrations.

## Seed data

Local and demonstration environments can load:

- One platform operator
- One demo tenant
- Demo users for each system role
- The Northline catalog from `docs/19-demo-scenario.md`

Seed credentials are local-only and documented in implementation setup notes when implementation begins.

## Backup and retention

- Database backups run on a schedule in production.
- Object storage versioning or backup covers uploaded files.
- Audit events are retained for at least 365 days in the first production policy.
- Revoked tokens remain as metadata without recoverable secrets.
- Archived products remain restorable until a tenant retention action removes them.

## Data export for tenant exit

A tenant owner can export catalog schemas, records, identifiers, relations, and asset manifests. This supports operational portability for a market product.

# API design

Base path: `/api/v1`

The API serves the admin panel, the public catalog, and token clients. Responses are JSON except file downloads and generated documents.

## Conventions

| Topic | Rule |
| --- | --- |
| Auth | Session access token or `Authorization: Bearer` |
| Tenant | Taken from the authenticated principal, or from the public catalog host or key for anonymous catalog reads |
| Time | ISO 8601 UTC |
| IDs | UUID strings |
| Errors | `{ "error": { "code", "message", "requestId", "fields": [] } }` |
| Lists | Paginated, with `items` and page metadata |
| Writes | Validate content type, schema, permissions, and tenant ownership |
| Concurrency | Revision number or `updatedAt` precondition on record updates |

## Error codes

| Code | Meaning |
| --- | --- |
| unauthenticated | Credential missing or invalid |
| forbidden | Credential valid, action not allowed |
| not_found | Resource missing or hidden from the caller |
| validation_failed | Payload or field values failed validation |
| conflict | Unique identifier or concurrent update conflict |
| schema_invalid | Schema definition cannot be saved or published |
| evaluation_failed | Calculation or identifier generation failed |
| rate_limited | Too many requests |
| payload_too_large | Body or upload exceeds limits |

## Authentication endpoints

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/login` | Public | Start a session |
| POST | `/auth/refresh` | Refresh cookie | Rotate session tokens |
| POST | `/auth/logout` | Session | Revoke current session |
| POST | `/auth/password/forgot` | Public | Start password reset |
| POST | `/auth/password/reset` | Reset token | Set a new password |
| POST | `/auth/invite/accept` | Invite token | Activate an invited user |
| GET | `/auth/me` | Session | Current user, tenant, roles, and permissions |

## Tenant and access administration

| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/tenant` | Signed-in member | Tenant profile |
| PATCH | `/tenant` | tenant.manage | Update settings and branding |
| GET | `/users` | user.manage | List users |
| POST | `/users/invites` | user.manage | Invite a user |
| PATCH | `/users/{id}` | user.manage | Update status or profile |
| PUT | `/users/{id}/roles` | role.manage | Assign roles and catalog scopes |
| GET | `/roles` | role.manage | List roles |
| POST | `/roles` | role.manage | Create a custom role |
| PATCH | `/roles/{id}` | role.manage | Update a custom role |
| GET | `/permissions` | role.manage | List assignable permissions |
| GET | `/tokens` | token.manage | List token metadata |
| POST | `/tokens` | token.manage | Create a token and return the secret once |
| POST | `/tokens/{id}/revoke` | token.manage | Revoke a token |
| GET | `/customer-groups` | user.manage | List customer groups |
| POST | `/customer-groups` | user.manage | Create a customer group |

## Catalog structure

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/catalogs` | Authenticated or token | List catalogs visible to the caller |
| POST | `/catalogs` | catalog.manage | Create a catalog |
| GET | `/catalogs/{id}` | Catalog read | Catalog metadata |
| PATCH | `/catalogs/{id}` | catalog.manage | Update catalog |
| POST | `/catalogs/{id}/publish` | catalog.manage | Publish catalog |
| GET | `/catalogs/{id}/categories` | Catalog read | Category tree with caller-visible counts |
| POST | `/catalogs/{id}/categories` | category.manage | Create a category |
| PATCH | `/categories/{id}` | category.manage | Update or move a category |
| POST | `/categories/{id}/archive` | category.manage | Archive a category |
| GET | `/catalogs/{id}/labels` | Catalog read | Classification labels |
| POST | `/catalogs/{id}/labels` | catalog.manage | Create a label |

Public catalog reads use the same resources under caller-filtered results. A public catalog key can be passed as a header or resolved from the host.

## Families and schemas

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/catalogs/{id}/families` | Catalog read | List families |
| POST | `/catalogs/{id}/families` | schema.manage | Create a family |
| GET | `/families/{id}` | Catalog read | Family metadata |
| PATCH | `/families/{id}` | schema.manage | Update family metadata |
| GET | `/families/{id}/schemas` | schema.read or schema.manage | List schema versions |
| POST | `/families/{id}/schemas` | schema.manage | Create a draft schema version |
| GET | `/schemas/{id}` | schema.read or published family read | Schema definition filtered for the caller |
| PUT | `/schemas/{id}` | schema.manage | Replace a draft schema definition |
| POST | `/schemas/{id}/validate` | schema.manage | Validate a draft schema |
| POST | `/schemas/{id}/publish` | schema.publish | Publish an immutable schema version |
| GET | `/families/{id}/identifier-schemes` | schema.manage | List identifier schemes |
| PUT | `/families/{id}/identifier-schemes` | schema.manage | Save draft identifier schemes |
| GET | `/families/{id}/lookups` | schema.manage | List lookup tables |
| PUT | `/lookups/{id}` | schema.manage | Update a lookup table |

## Products and revisions

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/catalogs/{id}/products` | Catalog read | List products with list projections |
| POST | `/families/{id}/products` | product.create | Create a product and draft revision |
| GET | `/products/{id}` | Record read | Product detail for the caller |
| GET | `/products/by-identifier/{value}` | Catalog read | Resolve a product by identifier |
| PATCH | `/products/{id}` | product.update | Update product metadata |
| GET | `/products/{id}/revisions` | product.read_draft | List revisions |
| GET | `/products/{id}/draft` | product.read_draft | Current draft values |
| PUT | `/products/{id}/draft` | product.update | Save draft values and recalculate |
| POST | `/products/{id}/submit` | product.submit | Submit draft for review |
| POST | `/products/{id}/publish` | product.publish | Publish the approved draft |
| POST | `/products/{id}/archive` | product.archive | Archive the product |
| POST | `/products/{id}/preview` | product.read_draft | Evaluate draft as a selected audience |
| POST | `/products/{id}/identifier-override` | product.identifier.override | Set or clear a manual identifier |

List query parameters include category, family, label, search text, publication state for staff, filterable attributes, sort, and page.

List rows include configured columns and the primary identifier.

## Evaluation and configuration

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/products/{id}/evaluate` | configuration.evaluate or public catalog evaluate | Recalculate fields, identifiers, and details |
| POST | `/products/{id}/explode` | configuration.evaluate or public catalog evaluate | Expand an identifier into values and evaluate |
| POST | `/products/{id}/reset` | configuration.evaluate or public catalog evaluate | Return defaults, optionally for one path |
| POST | `/products/{id}/shares` | configuration.evaluate or public catalog evaluate | Create a share snapshot |
| GET | `/shares/{code}` | Share read | Load a shared configuration |
| GET | `/products/{id}/datasheet` | Record read | Download generated datasheet |

Evaluate request:

```json
{
  "schemaVersionId": "uuid",
  "values": {},
  "changedPath": "temperature_range",
  "audience": "public"
}
```

Staff preview can request audience `internal`, `customer`, or `public`. Public callers always receive the public audience.

Evaluate response follows the shape in `docs/07-product-identity-and-calculation.md`, filtered for the audience.

## Relations, media, and documents

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/products/{id}/relations` | Record read | Accessories and related products |
| PUT | `/products/{id}/relations` | product.update | Replace relation set on the draft |
| POST | `/media` | media.manage | Upload a file or image |
| GET | `/media/{id}` | Media read | Download or redirect to a signed URL |
| PATCH | `/media/{id}` | media.manage | Update alt text and visibility |
| PUT | `/products/{id}/media` | product.update | Attach media and documents to the draft |
| GET | `/products/{id}/documents` | Record read | List visible documents |

Upload uses multipart form data. The API checks size, extension, and detected content type.

## Search, compare, and export

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/catalogs/{id}/search` | Catalog read | Search visible products |
| POST | `/catalogs/{id}/compare` | Catalog read | Compare selected products on comparable fields |
| POST | `/catalogs/{id}/exports` | export.run | Start an export job |
| GET | `/exports/{id}` | export.run | Export job status and download |
| POST | `/catalogs/{id}/imports` | import.run | Upload and start an import job |
| GET | `/imports/{id}` | import.run | Import job status and row errors |

Compare accepts up to 4 product identifiers or IDs and returns a matrix of comparable fields.

## Audit

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/audit` | audit.read | Filter audit events by entity, actor, action, and time |

## Health

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Liveness |
| GET | `/health/ready` | Public or internal network | Dependency readiness |

## Public catalog convenience routes

The public web application can use the same API. Optional catalog-facing aliases may be added later if URL stability for external consumers needs a dedicated public namespace. The first implementation keeps one resource model and filters by principal.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/public/catalogs/{slug}` | Public / token / signed-in | Catalog metadata |
| GET | `/public/catalogs/{slug}/products` | Public / token / signed-in | Published product list |
| GET | `/public/catalogs/{slug}/products/{productSlug}` | Public / token / signed-in | Published product detail |
| GET | `/public/catalogs/{slug}/id/{identifier}` | Public / token / signed-in | Resolve commercial name / order code / part number to product values (no schema) |
| POST | `/public/catalogs/{slug}/resolve` | Public / token / signed-in | Topology resolve: hydrate a node from a catalog ID and detect planned-config mismatch |

### Topology resolve

External topology / planning apps call this when a customer applies a catalog ID to a virtual node.

Request:

```json
{
  "identifier": "NLX20-4TX-EEC-HL",
  "plannedValues": { "fe_ports": "08" },
  "productId": "optional-if-family-already-known"
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `identifier` | yes | Commercial name, order code, or part number |
| `plannedValues` | no | Configuration already planned on the node before the ID was applied |
| `productId` | no | Pin resolve to a known family product when the app already selected one |

Response statuses:

| `status` | `alert` | App owner action |
| --- | --- | --- |
| `applied` | false | No meaningful planned config. Apply `applyValues` / `evaluation` onto the virtual node |
| `matched` | false | Planned config already matches the ID. Safe to proceed |
| `mismatched` | true | Planned config conflicts with the ID. Show UI alert using `message` and `mismatches[]` |
| `unresolved` | true | ID not found or could not be exploded |

`mismatches[]` entries include `path`, `label`, `planned`, and `fromIdentifier` so the owning app can highlight conflicting fields.

## Rate limits

| Caller | Baseline |
| --- | --- |
| Anonymous catalog read | Moderate per IP |
| Anonymous evaluate and explode | Stricter per IP |
| Signed-in user | Higher per user |
| Access token | Per token, according to rate limit class |
| Login | Strict per IP and account |

## Idempotency

`POST` requests that create products, tokens, shares, imports, and exports accept `Idempotency-Key`. Repeating the same key with the same body returns the original result. Reusing a key with a different body returns conflict.

## Versioning

Breaking API changes create `/api/v2`. Additive fields can appear in `v1` responses. Clients ignore unknown fields.

## Webhook reservation

Outbound webhooks for publication events are reserved for a later release. The publication event table is the source those webhooks will read.

# Domain model

## Overview

```mermaid
erDiagram
  TENANT ||--o{ USER : has
  TENANT ||--o{ ROLE : defines
  TENANT ||--o{ ACCESS_TOKEN : issues
  TENANT ||--o{ CATALOG : owns
  USER ||--o{ MEMBERSHIP : joins
  ROLE ||--o{ MEMBERSHIP : grants
  CATALOG ||--o{ CATEGORY : contains
  CATEGORY ||--o{ CATEGORY : nests
  CATEGORY ||--o{ PRODUCT_FAMILY : groups
  PRODUCT_FAMILY ||--o{ SCHEMA_VERSION : versions
  PRODUCT_FAMILY ||--o{ IDENTIFIER_SCHEME : defines
  PRODUCT_FAMILY ||--o{ PRODUCT : contains
  PRODUCT ||--o{ PRODUCT_REVISION : revisions
  PRODUCT ||--o{ PRODUCT_IDENTIFIER : identifies
  PRODUCT ||--o{ MEDIA_ASSET : attaches
  PRODUCT ||--o{ DOCUMENT_ASSET : attaches
  PRODUCT ||--o{ PRODUCT_RELATION : relates
  SCHEMA_VERSION ||--o{ PRODUCT_REVISION : shapes
  IDENTIFIER_SCHEME ||--o{ PRODUCT_IDENTIFIER : generates
  PRODUCT ||--o{ CONFIGURATION_SHARE : shares
  TENANT ||--o{ AUDIT_EVENT : records
```

## Tenancy and access entities

### Tenant

An organization using the platform.

| Field | Purpose |
| --- | --- |
| id | Stable tenant key |
| name | Company name |
| slug | URL and host key |
| status | active, suspended, or closed |
| default_locale | Fallback language |
| timezone | Administrative timestamps |
| branding | Logo, colors, and public catalog title |
| settings | Public access mode, saved configuration policy, locale list |

### User

A person who can sign in.

| Field | Purpose |
| --- | --- |
| id | Stable user key |
| email | Login identifier, unique per platform or per tenant according to the confirmed decision |
| password_hash | Argon2id hash |
| status | invited, active, locked, or disabled |
| display_name | Shown in admin and audit |
| last_login_at | Security review |

### Membership

Connects a user to a tenant with one or more roles and optional catalog scopes.

### Role

A named permission set. System roles are created for each tenant. Tenant owners can add custom roles from the permission catalog.

### Permission

An action key, such as `product.update` or `token.create`. Permissions are platform-defined.

### Customer group

A named audience for signed-in customer users. Grants extra catalogs, fields, or documents.

### Session

A refresh-token session for a signed-in user, with expiry, rotation family, device metadata, and revocation time.

### Access token

A machine or integration credential.

| Field | Purpose |
| --- | --- |
| id | Token record key |
| tenant_id | Owning tenant |
| name | Operator label |
| token_prefix | Public lookup prefix |
| token_hash | Hash of the secret |
| scopes | Allowed actions |
| catalog_ids | Optional catalog limit |
| field_visibility | public, customer, or internal, capped by token type |
| expires_at | Optional expiry |
| last_used_at | Usage review |
| revoked_at | Revocation time |
| created_by | Issuing user |

## Catalog entities

### Catalog

A published assortment.

| Field | Purpose |
| --- | --- |
| id | Catalog key |
| tenant_id | Owner |
| name | Display name |
| slug | Public path |
| visibility | public, authenticated, or customer_group |
| status | draft, published, or archived |
| default_locale | Content language |
| region_mode | Optional assortment filtering |

Catalog visibility can be changed after publish. Anonymous API access requires `public`.

### Category

A node in the catalog tree.

| Field | Purpose |
| --- | --- |
| id | Category key |
| catalog_id | Owning catalog |
| parent_id | Parent node, empty for roots |
| name | Display name |
| slug | Path segment |
| sort_order | Sibling order |
| status | draft, published, or archived |
| description | Optional category text |

Category counts are computed from products visible to the current caller. They are not stored as the authority, though a cached count may be kept for published public trees.

### Classification label

An industry or business label attached to families or products, such as application, protocol, market, or certification group. Labels support filtering and admin organization.

### Product family

A product line that shares schema, rules, and identifier behavior.

| Field | Purpose |
| --- | --- |
| id | Family key |
| catalog_id | Owning catalog |
| category_id | Primary category |
| name | Family name |
| slug | Path segment |
| kind | fixed, configurable, or mixed |
| status | draft, published, or archived |
| active_schema_version_id | Published schema used by new records |

## Schema entities

### Schema version

An immutable published definition, or a mutable draft before publication.

| Field | Purpose |
| --- | --- |
| id | Version key |
| family_id | Owning family |
| version_number | Monotonic version |
| status | draft, published, or retired |
| definition | Full schema JSON |
| created_by | Author |
| published_at | Publication time |

### Schema field index

A normalized projection of the definition used for permissions, lists, filters, and validation of field paths.

| Field | Purpose |
| --- | --- |
| schema_version_id | Owning version |
| path | Stable field path, such as `ports.items[].connector` |
| field_key | Local key |
| field_type | Type name |
| parent_path | Containing group path |
| flags | required, listable, searchable, filterable, comparable, exportable |
| visibility | public, customer, internal |
| label | Default label |

## Product entities

### Product

The stable catalog item. A configurable family product can represent a family entry point, a saved base model, or a resolved variant, depending on `record_kind`.

| Field | Purpose |
| --- | --- |
| id | Product key |
| tenant_id | Owner |
| family_id | Owning family |
| category_id | Display category |
| record_kind | family_entry, fixed_product, or resolved_variant |
| slug | Public path key |
| status | draft, in_review, published, or archived |
| access_visibility | public, authenticated, or customer_group — API read gate, changeable after publish |
| draft_revision_id | Current editable revision |
| published_revision_id | Current public revision |
| primary_identifier | Cached display identifier of the published revision |

### Product revision

A versioned snapshot of product content.

| Field | Purpose |
| --- | --- |
| id | Revision key |
| product_id | Owning product |
| schema_version_id | Schema used by the values |
| revision_number | Monotonic number |
| state | draft, submitted, published, or superseded |
| values | JSONB value document |
| computed | JSONB calculated values and detail inputs |
| completion | incomplete, invalid, or complete |
| locale_values | Optional localized value overlays |
| created_by | Author |
| published_at | Publication time |

### Value document

The value document follows schema paths.

```json
{
  "name": "NLX20-4TX-EEC-HL",
  "description": "Managed industrial switch for DIN rail mounting.",
  "operating_temperature": { "min": -40, "max": 70, "unit": "C" },
  "interfaces": {
    "management": "USB-C",
    "digital_input": "1 x plug-in terminal block, 2-pin"
  },
  "port_groups": [
    {
      "quantity": 4,
      "speed": "10/100",
      "connector": "RJ45",
      "media_rows": [
        { "media": "Twisted pair", "distance": "0 - 100 m" }
      ]
    }
  ],
  "approvals": ["CE", "FCC", "ISA12.12.01"]
}
```

Nested objects represent nested forms. Arrays represent repeatable groups and tables. File and image fields store media asset IDs, not raw file bytes.

### Product identifier

| Field | Purpose |
| --- | --- |
| id | Identifier row key |
| product_id | Owning product |
| revision_id | Revision that produced it |
| scheme_id | Scheme used |
| scheme_version | Scheme version |
| kind | commercial_name, order_code, part_number, or custom |
| value | Generated or overridden identifier |
| normalized_value | Comparison form |
| meaning | JSON explanation of each part |
| source | generated, sequence, mapped, or manual |
| is_primary | Display identifier flag |

### Identifier scheme

| Field | Purpose |
| --- | --- |
| id | Scheme key |
| family_id | Owning family |
| kind | Identifier kind |
| version | Scheme version |
| mode | segments, template, expression, sequence, or map |
| definition | Scheme JSON |
| uniqueness_scope | tenant, catalog, or family |
| explode_enabled | Whether reverse parsing is supported |
| status | draft or published |

### Lookup table

Named tables used by formulas and identifier maps, such as option code to commercial suffix.

### Constraint rule

Stored inside the schema version or as related rule records owned by the family. Each rule has a condition, a target path, and an effect.

### Configuration share

A saved public snapshot of configuration values.

| Field | Purpose |
| --- | --- |
| id | Share key |
| public_code | Unguessable share code |
| product_id | Configured product or family entry |
| schema_version_id | Schema version |
| values | Shared configuration values |
| identifiers | Identifiers at share time |
| expires_at | Optional expiry |
| created_by | Optional user |

## Media and documents

### Media asset

Image or file owned by a tenant.

| Field | Purpose |
| --- | --- |
| id | Asset key |
| tenant_id | Owner |
| storage_key | Object storage key |
| filename | Original name |
| mime_type | Detected type |
| byte_size | Size |
| width and height | Image dimensions when applicable |
| alt_text | Accessibility text |
| visibility | public, customer, or internal |
| checksum | Integrity check |

### Document asset

A downloadable document with title, description, version label, locale, and media asset reference.

### Product media link

Attaches media or documents to a product, family, or category, with role such as primary image, gallery, datasheet source, or download.

## Relations

### Product relation

| Field | Purpose |
| --- | --- |
| from_product_id | Source product |
| to_product_id | Related product |
| relation_type | accessory, replacement, successor, compatible, or spare |
| condition | Optional rule that shows the relation only for matching configurations |
| sort_order | Display order |

## Publication and workflow

### Publication event

Records who published which revision, and the previous published revision.

### Review task

Tracks submit, approve, and return actions for schema or product changes when the tenant requires review.

## Audit

### Audit event

| Field | Purpose |
| --- | --- |
| id | Event key |
| tenant_id | Tenant, or empty for platform events |
| actor_type | user, token, system, or anonymous |
| actor_id | Actor key when known |
| action | Stable action name |
| entity_type | Changed entity |
| entity_id | Changed entity key |
| before | Redacted previous state when useful |
| after | Redacted new state when useful |
| request_id | Correlation |
| created_at | Event time |

Secrets, password hashes, and raw tokens are never written to audit payloads.

## Identity rules

- IDs are UUIDs.
- Public URLs use slugs plus the product identifier or product ID where a slug alone is not unique.
- Field paths remain stable across schema versions when the field meaning stays the same. Renames create an explicit migration map.
- Deleting a published product archives it. Hard delete is an administrative retention action.

## Record kinds

| Kind | Use |
| --- | --- |
| family_entry | The configurable product a buyer opens, such as a family configurator |
| fixed_product | A product with stored details and a stable identifier |
| resolved_variant | A configuration that has been saved or matched to a known sellable item |

A family entry holds defaults, option sources, and the configurator schema. A resolved variant holds the filled values, generated identifiers, and calculated details. Fixed products use the same record and schema machinery with configuration fields marked read-only or omitted from the public configure tab.

# Requirements

Requirements use stable IDs so later implementation and tests can refer to them.

## Catalog structure

| ID | Requirement |
| --- | --- |
| CAT-01 | A tenant can own one or more catalogs. |
| CAT-02 | A catalog has a nested category tree. |
| CAT-03 | Each category shows the count of published products visible to the current caller. |
| CAT-04 | A product family belongs to a category and owns a schema, identifier schemes, and layouts. |
| CAT-05 | A family can contain fixed products, configurable products, or both. |
| CAT-06 | Products can be related as accessories, replacements, successors, and compatible items. |
| CAT-07 | Products support classification labels for industry grouping and filtering. |
| CAT-08 | Catalog content supports draft, review, published, and archived states. |
| CAT-09 | Published catalog URLs remain stable when display names change, using slugs and identifiers. |

## Dynamic product data

| ID | Requirement |
| --- | --- |
| FRM-01 | A catalog administrator can define a product schema without changing application code. |
| FRM-02 | A schema can contain sections, descriptions, and any supported field type. |
| FRM-03 | Supported field types include text, long text, rich description, number, integer, decimal, unit value, range, boolean, select, multi-select, radio, date, datetime, email, URL, file, image, color, currency, reference, table, calculated field, and hidden value. |
| FRM-04 | A schema can contain nested forms. A nested form contains its own fields, sections, and further nested forms. |
| FRM-05 | A schema can contain repeatable groups. The editor and configurator can add and remove items. |
| FRM-06 | A repeated item can contain any field type, including tables, nested forms, and further repeatable groups within the configured depth limit. |
| FRM-07 | Fields support labels, help text, placeholders, units, defaults, required rules, validation, visibility, and read-only state. |
| FRM-08 | The same schema drives admin entry, configurator input, validation, API payloads, and detail rendering. |
| FRM-09 | Schema changes are versioned. Published records keep the schema version used to store them until an explicit migration runs. |
| FRM-10 | Field values can be marked listable, searchable, filterable, comparable, exportable, public, internal, or customer-only. |
| FRM-11 | Tables support typed columns, required columns, and add or remove row actions. |
| FRM-12 | The form engine returns field-level errors with stable field paths, including nested and repeated paths. |

## Product identity

| ID | Requirement |
| --- | --- |
| IDN-01 | A family can define one or more identifier schemes. |
| IDN-02 | An identifier can be assembled from filled values, option codes, literals, separators, padding, conditions, and sequences. |
| IDN-03 | Each generated identifier part can carry a meaning label for display and explanation. |
| IDN-04 | A family can generate a commercial name, an order code, a part number, and custom identifier kinds. |
| IDN-05 | Identifier generation runs when configuration values change and again when the record is saved. |
| IDN-06 | Generated identifiers are unique within the configured uniqueness scope. |
| IDN-07 | A caller can submit an identifier and receive the matching values when the scheme supports explode. |
| IDN-08 | The platform stores the scheme version and the value snapshot that produced an identifier. |
| IDN-09 | Manual override is allowed only when the scheme permits it, and the override is audited. |
| IDN-10 | Incomplete required segments produce a partial identifier state and a clear completion status. |

## Calculation and configuration

| ID | Requirement |
| --- | --- |
| CLC-01 | Calculated fields derive values from other fields, lookup tables, and formulas. |
| CLC-02 | Changing an input recalculates dependent fields, constraints, identifiers, and detail output. |
| CLC-03 | Constraints can enable, disable, hide, require, or preset other fields and options. |
| CLC-04 | Incompatible selections produce validation errors and keep the configuration unresolved. |
| CLC-05 | Formulas use a restricted expression language evaluated on the server. |
| CLC-06 | Calculation order follows declared dependencies and rejects cycles. |
| CLC-07 | Detail sections can show static values, field values, calculated values, conditional rows, and tables. |
| CLC-08 | A configuration can resolve to a stored product record when the generated identifier matches one. |
| CLC-09 | Reset can clear one field or the whole configuration back to defaults. |
| CLC-10 | Evaluation results include warnings, errors, completion state, and the projected detail model. |

## Product details at every data point

| ID | Requirement |
| --- | --- |
| DET-01 | Every stored value can be addressed by a stable field path. |
| DET-02 | List views can show configured columns from any listable field, including nested projections defined by the schema. |
| DET-03 | Search can match identifiers, names, descriptions, and searchable field values. |
| DET-04 | Filters can use filterable attributes, categories, labels, and publication state. |
| DET-05 | Compare can place selected products side by side using comparable fields. |
| DET-06 | Export includes the field paths and values permitted for the caller. |
| DET-07 | A product detail view shows identity, media, description, grouped attributes, documents, accessories, and relations. |
| DET-08 | Detail visibility follows field permission and publication rules. |
| DET-09 | A datasheet can be generated from the same detail projection. |
| DET-10 | Empty document and accessory states are explicit. |

## Authentication and access

| ID | Requirement |
| --- | --- |
| ACC-01 | Users authenticate with email and password, or with an invited account setup flow. |
| ACC-02 | Browser sessions use short-lived access tokens and rotating refresh tokens. |
| ACC-03 | Integrations authenticate with revocable access tokens that have scopes, expiry, and optional catalog limits. |
| ACC-04 | Access tokens are stored as hashes and shown in full only at creation. |
| ACC-05 | Roles group permissions. Permissions control actions on catalogs, schemas, records, publication, users, and tokens. |
| ACC-06 | Data access depends on tenant, role, token scope, catalog membership, publication state, and field visibility. |
| ACC-07 | Public visitors can read catalogs marked public, limited to published records and public fields. |
| ACC-08 | Customer accounts can receive additional catalogs or fields granted to their customer group. |
| ACC-09 | Failed authentication is rate limited. |
| ACC-10 | Token creation, revocation, login, and permission changes are audited. |
| ACC-11 | A caller without access receives the same not-found or forbidden result pattern defined by the API, without leaking hidden field values. |

## Admin panel

| ID | Requirement |
| --- | --- |
| ADM-01 | Administrators can sign in and manage the tenant workspace. |
| ADM-02 | Administrators can create and order categories. |
| ADM-03 | Administrators can design schemas, nested forms, repeaters, tables, layouts, constraints, formulas, and identifier schemes. |
| ADM-04 | Editors can create and edit product records through the rendered schema form. |
| ADM-05 | Editors can upload media and documents and attach them to records. |
| ADM-06 | Editors can manage relations, accessories, and classification labels. |
| ADM-07 | Reviewers can approve or return changes. |
| ADM-08 | Administrators can preview a record as a public visitor. |
| ADM-09 | Administrators can manage users, roles, customer groups, and access tokens. |
| ADM-10 | Administrators can import and export catalog data. |
| ADM-11 | Administrators can inspect audit history for a record, schema, or token. |
| ADM-12 | The schema designer can preview the form before publication. |

## Public catalog

| ID | Requirement |
| --- | --- |
| WEB-01 | Visitors can browse the category tree and open a category listing. |
| WEB-02 | Visitors can search and filter published products. |
| WEB-03 | A product page shows media, description, identifiers, and detail tabs. |
| WEB-04 | A configurable product shows the configure experience and updates identifiers and details as values change. |
| WEB-05 | A visitor can open a shared configuration link and see the same resolved state. |
| WEB-06 | A visitor can compare products and download a datasheet when those actions are enabled. |
| WEB-07 | Catalog pages work on desktop and mobile layouts. |
| WEB-08 | Product pages expose stable URLs suitable for sharing and search indexing when the catalog is public. |
| WEB-09 | The catalog respects the caller’s access rights, including signed-in customer views. |

## Platform quality

| ID | Requirement |
| --- | --- |
| SYS-01 | The API validates every write on the server, including nested form payloads. |
| SYS-02 | Tenant data is isolated in every query, file path, search index, and export. |
| SYS-03 | List endpoints are paginated. |
| SYS-04 | Mutating requests that create records accept an idempotency key where retries are expected. |
| SYS-05 | The platform records structured logs, request IDs, and audit events. |
| SYS-06 | File uploads are type-checked, size-limited, and stored outside the public application root. |
| SYS-07 | The system can seed the demo scenario for local demonstration. |
| SYS-08 | Backups cover database and uploaded files. |
| SYS-09 | Configuration evaluation for a single product completes within the response budget defined in architecture. |
| SYS-10 | Administrative actions that publish or delete require explicit confirmation in the admin panel. |

## First-release boundary

The first market release includes the requirements above, except quote workflow, price books, billing, and embeddable widgets. Request Quote may exist as a stored inquiry form if it can be delivered without delaying the catalog core. Otherwise it remains a visible later action with the data model reserved.

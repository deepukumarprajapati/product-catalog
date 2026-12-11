# Admin panel

The admin panel is the workspace where a tenant enters, structures, reviews, and publishes catalog data.

## Access

Users sign in with email and password. The panel shows only navigation and actions allowed by the current permissions. Direct URLs still depend on API authorization.

Signed-out users are sent to the login page. Expired sessions attempt refresh once, then return to login.

## Information architecture

| Area | Purpose |
| --- | --- |
| Dashboard | Draft counts, review queue, recent publications, failed jobs |
| Catalogs | Catalog list, visibility, publication, and branding overrides |
| Categories | Tree editor with order, names, and status |
| Families | Family list and family workspace |
| Products | Searchable product list across families |
| Media | Media and document library |
| Imports | Import jobs and row errors |
| Exports | Export jobs and downloads |
| Users | Invitations, status, roles, and catalog scopes |
| Customer groups | Customer audiences and grants |
| Tokens | Access token metadata, creation, and revocation |
| Audit | Filterable change history |
| Settings | Tenant profile, locale, and catalog defaults |

## Family workspace

A family workspace contains:

- Overview and category placement
- Schema designer
- Identifier schemes
- Lookup tables
- Layouts for admin, configure, detail, and list
- Product records in the family
- Preview

## Schema designer

The designer lets a catalog administrator build a form without code.

Capabilities:

- Add, reorder, and remove sections
- Add fields of every supported type
- Edit labels, help text, descriptions, defaults, validation, visibility, and list flags
- Define select options with code, label, and metadata
- Add nested forms and edit their child fields
- Add repeatable groups, including nested forms, tables, and nested repeaters inside an item
- Add tables and define typed columns
- Define conditions, constraints, and formulas
- Bind detail layout rows to fields and calculated values
- Choose list columns
- Preview the form in admin, configure, and detail modes
- Validate the draft and show definition errors
- Publish the schema when the caller has publish rights

The designer stores the schema document described in `docs/06-dynamic-form-engine.md`. Preview uses the same renderer as product entry.

## Identifier scheme editor

The editor supports segment, template, expression, sequence, and map schemes.

For a segment scheme, the administrator can:

- Add segments and set order
- Choose the source path, literal, formula, lookup, or sequence
- Set separators, padding, and include conditions
- Set meaning labels
- Choose uniqueness scope
- Enable explode and define reverse mapping
- Test the scheme against sample values
- Test explode with a sample identifier

Test results show the generated identifier, part meanings, missing fields, and errors.

## Product list

The product list shows family, category, primary identifier, status, completion, and configured list columns.

Operators can filter by category, family, status, label, and listable attributes. Search matches identifiers, names, and searchable values.

Row actions include open, preview, duplicate draft, submit, publish, and archive, according to permission and state.

## Product editor

The product editor renders the family schema in admin mode.

The editor supports:

- All field types from the schema
- Nested form sections
- Add-more and remove actions for repeatable groups and table rows
- Nested editing inside repeated items
- Media and image selection from the library or direct upload
- Relation editing for accessories and related products
- Label assignment
- Live evaluation of calculated fields and identifiers
- Field errors next to the matching path, including nested paths
- Save draft
- Preview as public, customer, or internal audience
- Submit, publish, or return, according to workflow and permission

The header shows the current primary identifier, identifier status, completion state, and revision state.

When an identifier scheme allows override, an authorized editor can set a manual value and see that the value is marked as overridden.

## Category editor

The category editor shows the tree, published and draft status, and product counts for staff view.

Operators can create child categories, rename, reorder, move, and archive. Archiving a category that still has products requires those products to be moved or archived first.

## Media library

The library lists images, files, and documents with type, size, visibility, and usage.

Operators can upload, set alt text, set visibility, and see which products use an asset. Replacing a file creates a new asset version so published products keep the file they referenced until republished.

## Review and publication

When review is required:

1. An editor saves a complete draft.
2. The editor submits it.
3. A reviewer opens the submitted revision, compares it with the published revision, and approves or returns it with a comment.
4. Publication writes the published snapshot and updates catalog counts and search.

When review is not required, a caller with publish rights can publish a complete valid draft directly.

Publication is blocked when the draft is incomplete, invalid, or has an unresolved identifier collision.

## Preview

Preview opens the product detail and configurator as the selected audience. It uses draft values and the draft or active schema version attached to that draft. Preview does not publish.

## Users and roles

Administrators invite users by email, assign roles, and limit memberships to selected catalogs when needed. Disabled users lose access on the next request.

## Token management

The token screen lists name, prefix, scopes, catalogs, visibility ceiling, expiry, last use, and status.

Creating a token requires name, scopes, and optional limits. The secret is displayed once with a copy action and a warning that it cannot be shown again. Revocation takes effect immediately.

## Import and export

Import accepts CSV, XLSX, or JSON using a family mapping. The job validates rows against the schema, reports path-level errors, and writes valid rows as drafts. Publication of imported rows remains a separate action.

Export writes permitted fields, identifiers, categories, and relations for the selected catalog or family. Internal fields are included only when the caller can read them.

## Audit view

Audit entries show time, actor, action, entity, and a readable summary. Record history can be opened from the product editor.

## Empty, error, and permission states

Each area has an empty state with the next allowed action. Failed saves keep entered values and show the API error. A permission failure shows a forbidden message and leaves other allowed areas available.

## Responsive expectation

The admin panel is designed for desktop catalog work. Tablet layout remains usable for review and product editing. Phone layout is secondary for the first release and must still allow login, review, and read-only inspection.

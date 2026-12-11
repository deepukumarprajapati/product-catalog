# Acceptance criteria

These criteria define when each capability is complete. They also serve as the checklist for later verification.

## Authentication and access

- A user can sign in with a valid account and receive a session.
- An invalid password is rejected without revealing whether the email exists.
- Refresh rotates the refresh token, and reuse of a rotated token revokes the session family.
- Logout prevents further use of that session.
- An access token can read published catalog data within its scopes and catalogs.
- An access token without write scope cannot change products.
- A revoked or expired token is rejected.
- A product editor cannot manage tokens unless also granted that permission.
- A caller from one tenant cannot read another tenant's records.
- Public catalog responses omit internal fields and draft products.
- Customer fields appear for a granted customer user and stay hidden from anonymous visitors.

## Catalog structure

- An administrator can create a catalog and a nested category tree.
- Category counts match the products visible to the current caller.
- A family can be placed in a category and published with its catalog.
- Classification labels can be assigned and used as filters.

## Dynamic forms

- A schema can be created with text, description, number, select, table, nested form, and repeatable group fields.
- A repeatable group can add and remove items.
- A repeated item can contain a nested form, a table, and another repeatable group within depth limits.
- Saving invalid nested values returns errors with the nested field path.
- Hidden conditional fields do not block completion when they are not required while hidden.
- Published schema versions cannot be edited in place.
- Admin entry, configuration, and detail rendering all use the same schema definition.

## Product records

- An editor can create a draft, save nested and repeated values, attach media, and attach documents.
- List views can show configured columns from listable fields.
- Search can find a product by identifier, name, and searchable value.
- Relations can attach accessories and related products.
- A draft remains invisible on the public catalog until publication.

## Identifiers

- Filling configuration values generates the commercial name, order code, and part number according to the family schemes.
- The commercial name parts have stored meanings.
- Changing a contributing value changes the generated identifier.
- An incomplete required segment leaves the identifier partial.
- A duplicate identifier in the uniqueness scope is rejected on save.
- Explode of a generated identifier restores values that generate the same identifier.
- An invalid identifier returns an error and leaves current values unchanged.
- A permitted manual override is stored and audited.

## Calculation

- Changing a configuration value recalculates dependent field states.
- Incompatible options become disabled.
- Calculated values such as port summary and power update from filled data.
- Conditional detail rows appear only when their condition is true.
- A formula cycle prevents schema publication.
- Evaluation of nested and repeated values can feed formulas.
- Reset restores defaults and recalculates identifiers and details.

## Admin panel

- An administrator can sign in and reach the workspace.
- A catalog administrator can design a schema, preview it, and publish it.
- An editor can enter product data through the rendered form, including add-more nested data.
- The editor shows calculated identifiers and field errors.
- A reviewer or publisher can publish a complete valid product.
- Preview shows the product as the public audience sees it.
- Token creation shows the secret once and lists only metadata afterward.
- Users without permission do not receive administrative data from the API.

## Public catalog

- A visitor can open a public catalog, browse categories, and see counts.
- A visitor can search and open a published product.
- The product page shows identifier, media, description, and detail sections.
- A configurable product updates identifier and details after option changes.
- Downloads and accessories show their data or an empty state.
- A share link reopens the shared configuration.
- Compare shows comparable fields for selected products.
- Datasheet download returns the visible details for the current product or configuration.
- Product pages remain usable on a mobile viewport.
- Direct access to a draft product URL returns not found for a public visitor.

## Publication and audit

- Publishing a product updates public reads to the new snapshot.
- Returning a submission keeps it unpublished and stores the review comment.
- Audit history records login, token changes, schema publication, product publication, and identifier override.

## Demo scenario

- The Northline demo catalog can be loaded.
- Configuring the demo switch produces a meaningful commercial name, an order code, calculated details, downloads or an empty download state, and matching accessories.
- Changing temperature or approval options changes the commercial name suffixes and the related detail values.

## Launch readiness

- Health checks report API readiness.
- Tenant data export can be produced by a tenant owner.
- The security checklist in `docs/13-security-and-compliance.md` is complete.
- Setup documentation explains how to run the platform and load the demo catalog.

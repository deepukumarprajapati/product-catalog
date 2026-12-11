# Public catalog frontend

The catalog frontend is the buyer-facing product view. It presents published product details, configuration, and documents according to the caller's access.

## Audiences

| Audience | Experience |
| --- | --- |
| Anonymous visitor | Public catalogs, published products, public fields |
| Signed-in customer | Granted catalogs, customer fields, and customer documents |
| Staff preview | Draft or published data for the selected audience, opened from admin |

## Main views

| View | Purpose |
| --- | --- |
| Catalog home | Catalog title, search, and top-level categories with counts |
| Category view | Child categories, family entries, and product listings |
| Search results | Matching products with identifiers and list columns |
| Family or product page | Media, description, identifiers, and tabs |
| Compare | Side-by-side comparable fields |
| Share view | Saved configuration opened by share code |
| Sign-in | Customer or staff login when a catalog requires it |
| Not found | Hidden, missing, or unpublished products |

## Navigation

The catalog shows a category tree. Each node displays its name and the count of products visible to the current caller.

Selecting a node opens that category. Breadcrumbs show the path back to the catalog home. The tree stays available while browsing product pages on desktop, and opens from a catalog menu on smaller screens.

Search is available from the header. Results can be narrowed by category, family, labels, and filterable attributes.

## Product page

The product page is the main detail view.

Header:

- Breadcrumb
- Product or family title
- Primary product identifier
- Identifier meaning, available as an expandable explanation
- Previous and next product in the current listing when available
- Product image and gallery
- Short description
- Primary commercial action, such as contact or quote request when enabled
- Compare, datasheet, share, and reset actions when enabled

Tabs:

| Tab | Content |
| --- | --- |
| Configure | Configuration form for configurable products |
| Details | Grouped product details from the detail projection |
| Downloads | Documents with title, description, version, and download action |
| Accessories | Related accessories and compatible products |

Fixed products can hide the Configure tab when the schema has no public configuration inputs. Details remain the default tab for those products.

## Configure experience

The configure tab renders configuration inputs from the schema. Inputs can be selects, text, numbers, nested groups, tables, and repeatable groups when the family schema uses them.

Behavior:

- Current values load from the published defaults or from the opened product configuration.
- Changing a value requests evaluation.
- Dependent options update, including disabled incompatible options.
- Calculated previews update.
- The product identifier updates from the filled values.
- Detail values update from the same evaluation result.
- Field errors appear beside the field path.
- Reset restores defaults for one field or for the whole configuration.
- Entering a known identifier runs explode and fills the form when the identifier is valid.

The page shows a completion state: incomplete, invalid, complete, or matched to a stored product.

While evaluation is in progress, the previous result stays visible and the page indicates that recalculation is running. A failed evaluation keeps the entered values and shows the error.

## Details experience

The details tab renders the detail projection.

It supports:

- Section headings
- Label and value rows
- Descriptions
- Calculated values
- Conditional rows that appear only for the current configuration
- Tables
- Nested group blocks
- Repeated group blocks
- Units and formatted ranges
- Links from reference fields to related products

Values the caller cannot see are omitted. Empty sections are omitted unless the layout marks them as always visible.

## Downloads

The downloads tab lists documents the caller may read. Each item shows title, description, version, language when present, and a download action.

When no documents are available, the tab shows an empty state.

## Accessories

The accessories tab lists related products whose relation conditions match the current configuration. Each item shows identifier, name, image when available, and a link to the related product.

When no accessories match, the tab shows an empty state.

## Identifier display

The primary identifier is visible in the header and updates after configuration changes.

A resolved identifier can show its parts and meanings, so a buyer can see why the ID changed. Secondary identifiers, such as order code and part number, appear in the details section when the layout includes them.

## Share

Share creates a snapshot of the current configuration and returns a link. Opening the link restores values, identifiers, and details for that snapshot, subject to current access rules.

If the underlying published family has changed incompatibly, the share view shows the stored snapshot values and a notice when live re-evaluation cannot reproduce the same schema version.

## Compare

A visitor can add products or configurations to compare, up to four items. The compare view aligns comparable fields and highlights differences.

## Datasheet

Datasheet download generates a document from the detail projection for the current published product or evaluated configuration. The document includes identifiers, visible details, and the catalog branding available to that audience.

## URLs

| Page | Pattern |
| --- | --- |
| Catalog home | `/c/{catalogSlug}` |
| Category | `/c/{catalogSlug}/{categorySlug}` |
| Product | `/c/{catalogSlug}/p/{productSlug}` |
| Product by identifier | `/c/{catalogSlug}/id/{identifier}` |
| Share | `/c/{catalogSlug}/s/{shareCode}` |
| Compare | `/c/{catalogSlug}/compare` |
| Search | `/c/{catalogSlug}/search?q=` |

Public product pages use stable URLs. Identifier URLs resolve to the current published product when the identifier is unique in the catalog.

## Access behavior

- A public catalog is readable without login.
- An authenticated catalog sends anonymous visitors to sign-in.
- A customer-group catalog shows only granted content after sign-in.
- Draft products are absent from public lists and return not found by public URL.
- Customer fields appear only for callers allowed to see them.

## Presentation

The first release uses a clean industrial catalog layout:

- Category navigation beside the content on desktop
- Product header with image and actions
- Tabbed detail area
- Readable specification rows and tables
- Tenant logo and name from branding settings

The layout must remain usable on mobile: category menu, stacked product header, horizontally scrollable tabs, and specification rows that keep label and value readable.

## Localization

The first release stores a default locale per catalog and can display localized labels when translations exist. Missing translations fall back to the default locale. Full translation workflow can follow after the catalog core is in place, while label storage remains locale-ready.

## Accessibility

- Form fields have labels
- Errors are associated with fields
- Tabs and tree controls are keyboard operable
- Images use alt text
- Status changes from recalculation are announced in a polite live region
- Color is not the only indicator of disabled options or errors

## Performance

Category trees and product pages load published data from the API. Configuration changes call evaluation and update the page from the response. Images use sized variants when available. Lists paginate or incrementally load rather than rendering an entire catalog at once.

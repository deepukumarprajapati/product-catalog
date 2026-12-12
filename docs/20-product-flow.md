# Atlas Catalog product flow

This document explains how company data is stored, who can fill it, and who can read it after authentication.

Each company is a tenant. The current demo company is Northline Industrial, tenant slug `northline`.

## Company A and Company B

Company A and Company B keep separate data.

| Company | Tenant | What the company owns |
| --- | --- | --- |
| Company A | Its own tenant, for example `northline` | Users, catalogs, categories, families, schemas, products, media, tokens, and audit history |
| Company B | A different tenant, for example `company-b` | Its own users, catalogs, categories, families, schemas, products, media, tokens, and audit history |

When a user signs in, the API binds the session to that user's tenant. Every later write stores the tenant from the session. The browser cannot choose another company's tenant for a write.

Example:

1. A Company A editor signs in and saves a product. The product is stored with Company A's tenant id.
2. A Company B editor signs in and saves a product. The product is stored with Company B's tenant id.
3. Company A staff listing catalogs or products receive only Company A records.
4. Company B staff listing catalogs or products receive only Company B records.
5. If a Company A user requests a Company B product id, the API returns not found.

Published products in a public catalog can be opened by visitors without login. That public view returns published records and public fields only. Drafts, internal fields, users, and tokens stay inside the owning company.

Company owners can mix open and locked API access:

| Control | Where | Values |
| --- | --- | --- |
| Catalog visibility | Admin → Catalogs (list or catalog detail) | `public`, `authenticated`, `customer_group` |
| Product API access | Admin → product editor → API access | `public`, `authenticated`, `customer_group` |

Rules:

- Anonymous API access requires **both** catalog visibility and product API access to be `public`.
- You can change either setting after publish. Switching a product from `public` to `authenticated` immediately blocks anonymous API reads of that product while leaving other public products open.
- Switching a whole catalog to `authenticated` blocks anonymous access for every product in that catalog.

## How access depends on authentication

The API decides the data from the caller identity.

| Caller | Authentication | Data returned |
| --- | --- | --- |
| Visitor | None | Published products in public catalogs, public fields only |
| Customer user | Session for that company | Published products the customer may read, plus customer fields. Internal fields stay hidden |
| Product editor | Session for that company | Drafts and product data for the same company |
| Catalog administrator | Session for that company | Catalogs, categories, schemas, and products for the same company |
| Reviewer | Session for that company | Review and publication of that company's products |
| Tenant owner | Session for that company | Full administration of that company, including users and tokens |
| Integration token | `Authorization: Bearer atl_live_...` | Only that token's company, scopes, catalogs, and visibility |

A signed-in request sends:

```http
Authorization: Bearer <accessToken>
```

Login also sets refresh cookies. The access token expires after 15 minutes.

Authentication checks happen on the server for every data path:

1. Identify the caller.
2. Resolve the caller's tenant.
3. Check the role permission or token scope.
4. Limit records to that tenant.
5. Hide fields the caller's audience cannot see.
6. Hide drafts from callers who cannot read drafts.

## Login path

| Use | Path | Demo account |
| --- | --- | --- |
| Admin login | http://localhost:3001/login | `admin@northline.example` |
| Customer login | http://localhost:3000/login | `customer@northline.example` |
| API login | `POST http://localhost:4000/api/v1/auth/login` | Any demo user |

Demo password for every Northline user: `Northline-Demo-12`.

| Email | Role | After login |
| --- | --- | --- |
| owner@northline.example | Tenant owner | Admin dashboard, including users and tokens |
| admin@northline.example | Catalog administrator | Admin dashboard for catalogs, schemas, and products |
| editor@northline.example | Product editor | Admin product data entry |
| reviewer@northline.example | Reviewer | Admin review and publication |
| customer@northline.example | Customer user | Public catalog, signed in as Casey Customer |

Admin login request:

```json
{
  "email": "admin@northline.example",
  "password": "Northline-Demo-12",
  "tenantSlug": "northline"
}
```

The current admin and customer login screens send tenant slug `northline`. A second company signs in with its own tenant slug through the same login API.

After admin login, the panel opens http://localhost:3001/dashboard.

After customer login, the catalog opens http://localhost:3000/c/northline and shows the signed-in name.

## Data filling path

Company staff fill product data in the admin panel.

1. Open the admin login path: http://localhost:3001/login
2. Sign in as `admin@northline.example` or `editor@northline.example`.
3. Open the product list: http://localhost:3001/products
4. Open the product to fill. The current demo NLX Rail Switch editor is http://localhost:3001/products/07d9b415-24e4-4060-b9a0-629dbba16af0
5. Fill the form. The editor includes text, description, selects, nested forms, tables, repeatable port groups, and internal notes.
6. Save draft. The API recalculates identifiers and details from the filled values.
7. Publish when the draft is complete. Published values become the public product detail.

Related filling paths:

| Task | Path |
| --- | --- |
| Catalog list | http://localhost:3001/catalogs |
| Catalog structure, categories, and families | http://localhost:3001/catalogs/c3e45687-a9bd-4141-b633-a0f8b456d2b8 |
| Family schema JSON | http://localhost:3001/families/94c71187-7fe5-4234-914b-de7a8fbca947 |
| Schema designer | http://localhost:3001/families/94c71187-7fe5-4234-914b-de7a8fbca947/schema |
| Media library upload | http://localhost:3001/media |
| Product primary image | Product editor → Product image upload (also attaches via `PUT /api/v1/products/{id}/media`) |
| Users | http://localhost:3001/users |
| Access tokens | http://localhost:3001/tokens |

The product id and catalog id above belong to the current seeded database. They change if the demo data is seeded again. The product list path stays the same.

API path for the same filling flow:

| Step | API |
| --- | --- |
| Create a product | `POST /api/v1/families/{familyId}/products` |
| Read the draft | `GET /api/v1/products/{productId}/draft` |
| Save filled values | `PUT /api/v1/products/{productId}/draft` with `{ "values": { ... } }` |
| Recalculate while editing | `POST /api/v1/products/{productId}/evaluate` |
| Publish | `POST /api/v1/products/{productId}/publish` |

Save draft uses the signed-in user's tenant. A Company A token or session cannot save values onto a Company B product.

## Demo product detail path

| View | Path |
| --- | --- |
| Catalog home | http://localhost:3000/c/northline |
| Category | http://localhost:3000/c/northline/industrial-networking |
| NLX Rail Switch detail and configuration | http://localhost:3000/c/northline/p/nlx-rail-switch |
| Open the same product by commercial name | http://localhost:3000/c/northline/id/NLX20-4TX-EEC-HL |
| Accessory detail | http://localhost:3000/c/northline/p/nlx-config-adapter |
| Search | http://localhost:3000/c/northline/search?q=terminal |
| Compare | http://localhost:3000/c/northline/compare |
| Product API detail | `GET http://localhost:4000/api/v1/public/catalogs/northline/products/nlx-rail-switch` |

The demo switch publishes as:

| Identifier | Value |
| --- | --- |
| Commercial name | `NLX20-4TX-EEC-HL` |
| Order code | `NLX20-04009999-TTCX99NLSESXX.X.XX` |
| Part number | `810170034` |

On the product page, changing a configuration field recalculates the identifier and details. Applying an order code fills the form from that identifier. Details, downloads, and accessories are available as tabs.

A visitor sees public fields. Internal notes such as the factory configuration note are omitted from the public product response. Company staff see those internal fields in the admin editor.

## Topology / planner app integration

Customer apps that do their own topology planning can apply a catalog ID to a virtual node and receive product data back from Atlas.

| Step | API |
| --- | --- |
| Apply catalog ID to a node | `POST /api/v1/public/catalogs/northline/resolve` with `{ "identifier": "NLX20-4TX-EEC-HL" }` |
| Detect conflict with already-planned config | Same endpoint with `{ "identifier": "...", "plannedValues": { ... } }` |

- ID first → response `status: "applied"` and `applyValues` hydrate the node.
- Planned config first, then ID that matches → `status: "matched"`.
- Planned config first, then ID that conflicts → `status: "mismatched"`, `alert: true`, and `mismatches[]` for the UI warning.

See `docs/09-api-design.md` for the full request/response contract.

## End-to-end flow

1. Company staff sign in on the admin login path.
2. The session identifies the company.
3. Staff fill product data on the product editor path.
4. The API stores the draft under that company, generates identifiers, and calculates details.
5. Staff publish the product.
6. Visitors open the demo product detail path and see the published public data.
7. A signed-in customer sees the published catalog for that company with customer-visible fields.
8. Another company's signed-in users continue to see and edit only their own company data.

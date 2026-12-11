# Product vision

## Goal

Atlas Catalog is software sold as a product. A manufacturer, distributor, or catalog operator uses it to publish industrial product data, configure product variants, and present complete product details to buyers, partners, and internal teams.

The first market fit is industrial and technical catalogs: networking, automation, electrical components, cable, connectors, machinery options, and similar configurable goods. The same platform also supports simpler fixed products that still need rich details, documents, and access control.

## Problem

Industrial products are often families of variants. A buyer selects ports, environment, approvals, voltage, housing, and software level. Those choices produce:

- A commercial product name whose parts carry meaning, such as `BRS20-4TX-EEC-HL`
- A structured order code whose segments map to option codes
- A part number
- A detail sheet whose values change with the selection, such as port summary, cable distance, power, temperature, approvals, dimensions, and accessories

Catalog teams also need one place to enter many kinds of product data: text, numbers, descriptions, tables, nested groups, and repeated rows. Access to that data differs by role, customer, region, and integration.

## Product promise

An operator can define a product family once, enter or import its rules and data, and let the platform produce valid configurations, identifiers, and detail views.

A buyer can browse a category tree, open a product, configure options, and see the identifier and technical details update from the filled values.

A partner system can read published catalog data through a scoped access token.

## Users

| User | Goal |
| --- | --- |
| Platform operator | Runs the hosted product, manages tenants, and supports launch operations |
| Tenant owner | Owns one company catalog, branding, users, and tokens |
| Catalog administrator | Defines catalogs, categories, schemas, identifier schemes, and publication rules |
| Product editor | Enters and updates product data, media, documents, and relations |
| Reviewer | Approves changes before publication |
| Internal viewer | Reads draft and published data allowed by role |
| Public buyer | Browses published catalog pages and configures products |
| Customer user | Signs in to see customer-specific catalogs, prices, or documents |
| API client | Reads or writes allowed data with a token |
| Sales user | Builds a configuration, shares it, and prepares a quote request |

## Core capabilities

1. Multi-catalog product information management
2. Hierarchical categories with product counts
3. Dynamic schemas for any product family
4. Admin data entry driven by those schemas
5. Configurator with dependent options and live recalculation
6. Product identifier generation from filled data
7. Reverse lookup from an identifier back to configuration values
8. Product detail pages with sections, tables, downloads, accessories, and related products
9. Search, filters, compare, share, and datasheet output
10. Authentication, role-based access, and token-based access
11. Publication workflow, audit history, import, and export
12. Tenant branding and locale-ready content

## Launch shape

The launch product is a web platform with three surfaces:

- Admin panel for catalog operators
- Public or customer catalog for product viewing and configuration
- HTTP API for integrations

The first release is multi-tenant ready, with one tenant able to operate immediately. Public catalog pages can be anonymous when the tenant marks a catalog as public. Administrative and integration access always requires authentication.

## Success for a first market release

- A catalog administrator can create a configurable family without code changes.
- An editor can fill nested and repeated product data and publish it.
- A configuration produces a stable, explainable identifier and a complete detail view.
- Changing a selection recalculates dependent options, identifier, and details.
- A public visitor sees only published, permitted data.
- An API token can read only the scopes and catalogs granted to it.
- The demo scenario in `docs/19-demo-scenario.md` works end to end.

## Later commercial expansion

- Quote lists and request-for-quote workflow
- Customer-specific price books
- Embeddable catalog widget
- Regional assortment rules
- Advanced classification mapping such as ETIM or ECLASS
- Usage metering and subscription billing
- Bulk channel exports for distributors

These stay outside the first implementation unless the user adds them to scope.

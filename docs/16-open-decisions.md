# Open decisions

Implementation can proceed with the proposed defaults after plan approval. Change a default here before the related phase starts if a different choice is required.

| ID | Decision | Proposed default | Status |
| --- | --- | --- | --- |
| D-01 | Product name | Atlas Catalog | Proposed |
| D-02 | Delivery model | Multi-tenant web platform, with one tenant usable immediately | Proposed |
| D-03 | Technology baseline | TypeScript, NestJS, PostgreSQL, Prisma, Next.js, Redis | Proposed |
| D-04 | Public catalog access | Anonymous read when a catalog is marked public | Proposed |
| D-05 | Email uniqueness | Unique per tenant, with login selecting tenant by workspace slug when needed | Proposed |
| D-06 | Review workflow | Optional per tenant, off by default for the first demo tenant | Proposed |
| D-07 | Quote request | Reserve the inquiry model; include a simple inquiry form if it fits Phase 9, otherwise leave the action for later | Proposed |
| D-08 | Hosting | Single HTTPS deployment with web, admin, API, and worker processes | Proposed |
| D-09 | Default locale | English, with locale-ready label storage | Proposed |
| D-10 | Primary demo family | Original Northline NLX switch family | Proposed |
| D-11 | Admin UI language | English for the first release | Proposed |
| D-12 | File storage in development | Local S3-compatible storage | Proposed |
| D-13 | Part number timing | Allocate sequence part numbers on save | Proposed |
| D-14 | Identifier case | Store display case, compare case-insensitively by default | Proposed |
| D-15 | First customer onboarding | Platform operator creates the tenant and owner invite | Proposed |

## Decisions that need a product owner answer only if the default is wrong

- Brand name and visual identity for launch
- Whether the first deployment is hosted SaaS, single-customer hosted, or both
- Whether public catalogs must require login for the first customer
- Whether quote requests are required for the first market release
- Preferred cloud or server environment

## Confirmation record

When a decision is confirmed or changed, update the status column and note the date. Later implementation follows the confirmed value.

# Security and compliance

This document defines the security baseline for a market launch of Atlas Catalog.

## Security goals

- Only authenticated principals can reach protected data.
- Authorization decides which tenant, catalog, record, field, and file a caller can access.
- Public catalog access reveals published public data only.
- Integration tokens are limited, revocable, and stored without recoverable secrets.
- Catalog changes and access changes leave an audit trail.
- Uploaded files cannot execute as application content.

## Transport and headers

- Production traffic uses HTTPS.
- Cookies used for refresh tokens are `HttpOnly`, `Secure`, and `SameSite=Lax` or stricter.
- API responses set content type and avoid caching authenticated responses in shared caches.
- Browser applications send a restrictive content security policy once the frontend is implemented.
- CORS allows only configured admin and catalog origins.

## Authentication controls

- Passwords are hashed with Argon2id.
- Access tokens are short-lived.
- Refresh tokens rotate and are stored hashed.
- Login, refresh, password reset, and token use are rate limited.
- Accounts lock temporarily after repeated failures.
- Invitation and reset tokens are single use and expire.
- Session revocation is checked on authenticated requests.

## Authorization controls

- Every API handler that returns or changes tenant data performs authorization.
- Tenant ID from the client is never trusted as the sole isolation key.
- Hidden records return not found when revealing existence would leak data.
- Field filtering happens on the server.
- Token scopes are checked independently of the admin UI.
- Public evaluation cannot request an internal audience.

## Input safety

- Request bodies are schema-validated.
- Dynamic form values are validated against the family schema.
- Rich text is sanitized before storage or display.
- Formula evaluation uses the restricted language in `docs/07-product-identity-and-calculation.md`.
- File names are normalized for storage and display.
- Import parsers treat files as data and do not execute macros or formulas from spreadsheets as code.
- SQL access uses parameterized queries through the ORM.

## Output safety

- Public payloads omit internal fields, draft values, password data, token hashes, and storage internals.
- Error messages for authentication stay generic.
- Logs redact passwords, raw tokens, refresh cookies, and authorization headers.
- Datasheets include only the audience-filtered detail projection.

## File safety

- Uploaded content type is detected from file bytes, not only from the client header.
- Files are stored in object storage, outside executable application paths.
- Downloads set content disposition and the stored content type.
- Image processing rejects files that fail decoding.
- Signed download URLs expire quickly.

## Tenant isolation

- Queries, jobs, caches, search, exports, and object keys include tenant identity.
- A user membership grants access only to that tenant.
- Background jobs re-check tenant ownership before writing results.
- Cross-tenant identifiers in URLs return not found.

## Administrative security

- Token secrets are shown once.
- Token creation is limited to authorized roles.
- The last tenant owner cannot be removed.
- Platform operator actions are audited.
- Production secrets come from environment configuration.

## Abuse protection

- Rate limits apply to login, public evaluation, explode, share creation, search, and uploads.
- Share codes are unguessable.
- Public catalog enumeration is limited by normal published navigation and rate limits.
- Export jobs are permission-checked and size-limited.

## Privacy

The platform stores account emails, names, login metadata, and optional inquiry contact details.

- Collect only data needed for catalog operation and inquiries.
- Allow tenant administrators to disable a user.
- Keep inquiry data visible only to permitted tenant staff.
- Document retention periods before production launch.
- Provide tenant export for operational data portability.

If the product is sold to customers in regions with privacy obligations, launch review includes a privacy notice, data processing terms, and deletion handling. Those legal documents are business deliverables alongside the software.

## Audit

Security-relevant events are written to the audit log and retained according to `docs/12-data-and-storage.md`.

## Dependency and deployment hygiene

- Dependencies are locked by the package manager lockfile.
- Production images run as a non-root user.
- Health endpoints do not expose secrets or tenant data.
- Debug endpoints stay disabled in production.

## Launch security checklist

- Authentication and token flows covered by tests
- Tenant isolation covered by tests
- Public field filtering covered by tests
- Upload validation covered by tests
- Rate limits enabled
- HTTPS configured
- Secrets absent from source control
- Backup restore tested once before launch
- Audit log writable and readable by authorized administrators

## Out of scope for the first security baseline

- Formal certification such as ISO 27001 or SOC 2
- Customer-managed encryption keys
- Single sign-on

SSO and certification can follow after the core access model is stable. The account and token design should leave room for SSO identities later.

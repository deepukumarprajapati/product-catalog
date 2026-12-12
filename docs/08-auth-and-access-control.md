# Authentication and access control

Data access depends on who the caller is, which tenant they belong to, which permissions they hold, and which fields and publication states those permissions allow.

## Principals

| Principal | How it is identified | Typical access |
| --- | --- | --- |
| Anonymous visitor | No credential, plus public catalog key or host | Published public catalogs and public fields |
| Signed-in user | Access token issued after login | Admin or customer features according to roles |
| Customer user | Signed-in user with customer-group membership | Published catalogs granted to that group, plus customer fields |
| API token | Bearer access token | Only the scopes, catalogs, and visibility granted to the token |
| Platform operator | Operator account on the platform tenant | Tenant provisioning and support access with audit |

## Login and session tokens

Browser authentication uses two tokens.

| Token | Lifetime | Storage | Purpose |
| --- | --- | --- | --- |
| Access token | 15 minutes | Memory or secure client storage, sent as bearer or httpOnly cookie according to the client | Authorizes API calls |
| Refresh token | 14 days, rotated on use | httpOnly, Secure, SameSite cookie for browsers | Issues a new access token |

Login flow:

1. The user submits email and password over HTTPS.
2. The API verifies the password hash and account status.
3. The API creates a session and returns an access token plus refresh cookie.
4. The access token contains subject, tenant, session ID, and token type.
5. Each request loads current roles and status, so a disabled user or revoked session stops working even if an old access token has not yet expired. A short permission cache may be used and is invalidated on role change.

Refresh flow:

1. The client sends the refresh cookie.
2. The API verifies the stored hash, expiry, and rotation family.
3. The API invalidates the used refresh token and issues a replacement.
4. Reuse of an already rotated refresh token revokes the session family.

Logout revokes the current session. Password change revokes all sessions for that user. Administrators can revoke another user's sessions.

Invited users receive a one-time setup token, set a password, and become active.

Password reset uses a one-time token with short expiry. The response does not reveal whether an email exists.

## Password rules

- Minimum length: 12 characters
- Stored only as Argon2id hashes
- Account locks temporarily after repeated failed logins
- Login and reset endpoints are rate limited by IP and account

## Roles

Each tenant starts with system roles.

| Role | Purpose |
| --- | --- |
| Tenant owner | Full tenant administration, including users and tokens |
| Catalog administrator | Catalogs, schemas, identifier schemes, publication settings |
| Product editor | Create and update product drafts, media, and relations |
| Reviewer | Review and publish submitted changes |
| Internal viewer | Read drafts and internal fields allowed to staff |
| Sales user | Read published data, evaluate configurations, and create inquiries |
| Customer user | Read published customer-visible data for granted groups |
| API manager | Create and revoke access tokens within owned scopes |

Custom roles can combine permissions. A membership can include catalog scope so an editor can manage one catalog without seeing another.

## Permissions

| Permission | Allows |
| --- | --- |
| tenant.manage | Tenant settings and branding |
| user.manage | Invite, disable, and assign users |
| role.manage | Create and assign roles |
| token.manage | Create, view metadata, and revoke access tokens |
| catalog.manage | Create and update catalogs |
| category.manage | Maintain the category tree |
| schema.manage | Edit draft schemas, rules, and identifier schemes |
| schema.publish | Publish schema versions |
| product.read_draft | Read draft records |
| product.create | Create records |
| product.update | Edit draft records |
| product.identifier.override | Manually override identifiers |
| product.submit | Submit records for review |
| product.publish | Publish records |
| product.archive | Archive records |
| product.read_internal | Read internal fields |
| media.manage | Upload and attach media and documents |
| import.run | Run imports |
| export.run | Run exports |
| audit.read | Read tenant audit history |
| catalog.read_published | Read published catalog data |
| configuration.evaluate | Evaluate a configuration |
| inquiry.create | Submit a quote or contact inquiry |

Public anonymous access is granted only by catalog visibility settings, and only for published reads and configuration evaluation of public catalogs.

## Authorization decision

Every protected operation checks:

1. Credential presence and validity, unless the endpoint allows anonymous public access
2. Tenant resolution
3. Token or session revocation and expiry
4. Required permission or token scope
5. Catalog scope
6. Record state
7. Field visibility

Write operations also check that submitted paths exist on the target schema and are writable by the caller.

## Field visibility

| Visibility | Who can read |
| --- | --- |
| public | Anyone who can read the published record |
| customer | Customer users and staff with published or draft rights, plus tokens granted customer visibility |
| internal | Staff with internal read rights, plus tokens granted internal visibility |

Draft values are visible only to principals with draft read rights, regardless of field visibility.

A public evaluation request can include public configuration inputs. The server loads internal defaults and internal calculation inputs from the published family definition. The response returns public calculated results and omits internal inputs.

## Catalog visibility

| Catalog visibility | Read rule |
| --- | --- |
| public | Anonymous visitors and any authenticated caller with catalog read access |
| authenticated | Signed-in tenant users and tokens with catalog read scope |
| customer_group | Signed-in users in granted customer groups, staff, and tokens granted that catalog |

A product published inside a catalog still follows catalog visibility, and also its own `accessVisibility`:

| Product accessVisibility | Read rule |
| --- | --- |
| public | Allowed for any caller who can read the catalog |
| authenticated | Requires a signed-in user or API token; anonymous callers get not found |
| customer_group | Requires customer catalog rights or staff |

Anonymous callers need catalog visibility `public` **and** product accessVisibility `public`.

## Token-based access

Access tokens are for integrations, partner catalogs, and automation.

Token format:

- Prefix for lookup, such as `atl_live_`
- Public token identifier
- Secret portion with high entropy

The full token is shown once at creation. The database stores a SHA-256 hash of the secret, or a keyed hash if the deployment has a token pepper.

Token properties:

| Property | Purpose |
| --- | --- |
| scopes | Subset of permissions allowed for tokens |
| catalog IDs | Optional limit to selected catalogs |
| visibility ceiling | public, customer, or internal |
| expires_at | Optional expiry |
| IP allowlist | Optional source restriction |
| rate limit class | Standard or elevated integration limit |

Token scopes cannot exceed the permissions of the user who creates the token, and cannot include user management. A token with `catalog.read_published` can read published data within its visibility ceiling. A token with product write scopes can change drafts only when those scopes are granted.

Requests send the token as:

```http
Authorization: Bearer atl_live_...
```

Revoked, expired, or unknown tokens return unauthorized. The API updates `last_used_at` without writing the raw token to logs.

## Token scopes for the first release

| Scope | Access |
| --- | --- |
| catalog.read_published | Read published catalogs, categories, products, and public details |
| catalog.read_customer | Read customer-visible published fields |
| catalog.read_internal | Read internal published fields |
| product.read_draft | Read drafts |
| product.write | Create and update drafts |
| product.publish | Publish records |
| schema.read | Read schema definitions allowed to the token |
| configuration.evaluate | Evaluate configurations |
| media.read | Read permitted media and documents |
| export.run | Export permitted data |

## Data access by surface

| Surface | Credential | Data returned |
| --- | --- | --- |
| Public catalog | Anonymous or optional session | Published records in visible catalogs, filtered fields |
| Customer catalog | User session | Published records plus customer fields and granted catalogs |
| Admin panel | User session | Drafts, schemas, and internal fields according to role |
| Integration API | Access token | Only token scopes, catalogs, and visibility |
| Datasheet download | Same principal as the product read | Detail projection filtered for that principal |
| Media download | Same principal as the asset read | File stream or short-lived signed URL |

## Media access

Public assets attached to published public products can be read through the catalog media endpoint or a short-lived signed URL.

Internal assets require a principal allowed to read them. Signed URLs include tenant, asset, expiry, and permission context. Object storage keys are not accepted as authorization.

## Administrative safeguards

- Only tenant owners and API managers can create tokens.
- Token creation requires recent authentication when the session is older than the step-up window.
- Role changes take effect on the next request.
- The last tenant owner cannot be removed or demoted.
- Support access by a platform operator is time-limited and audited.

## Error behavior

| Case | Result |
| --- | --- |
| Missing or invalid credential on a protected endpoint | 401 |
| Valid credential without permission | 403 |
| Record outside tenant or outside catalog scope | 404 |
| Field not visible | Field omitted from reads; write to that field returns 403 |
| Public request for draft or archived product | 404 |

## Audit events

The access module records:

- Login success and failure
- Logout and session revocation
- Password change and reset completion
- User invite, disable, and role assignment
- Token creation, use from a new source when tracked, and revocation
- Denied publication and denied token management attempts

## First implementation notes

Authentication and authorization are server responsibilities. Frontend route guards improve navigation, and they do not replace API checks.

The public catalog may call evaluation without login when the catalog is public. That call still applies public field filtering and rate limits.

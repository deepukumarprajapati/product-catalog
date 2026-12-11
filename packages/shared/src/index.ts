export const PERMISSIONS = [
  "tenant.manage",
  "user.manage",
  "role.manage",
  "token.manage",
  "catalog.manage",
  "category.manage",
  "schema.manage",
  "schema.publish",
  "schema.read",
  "product.read_draft",
  "product.create",
  "product.update",
  "product.identifier.override",
  "product.submit",
  "product.publish",
  "product.archive",
  "product.read_internal",
  "media.manage",
  "media.read",
  "import.run",
  "export.run",
  "audit.read",
  "catalog.read_published",
  "catalog.read_customer",
  "catalog.read_internal",
  "configuration.evaluate",
  "inquiry.create",
  "product.write",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  tenant_owner: [...PERMISSIONS],
  catalog_admin: [
    "catalog.manage",
    "category.manage",
    "schema.manage",
    "schema.publish",
    "schema.read",
    "product.read_draft",
    "product.create",
    "product.update",
    "product.identifier.override",
    "product.submit",
    "product.publish",
    "product.archive",
    "product.read_internal",
    "media.manage",
    "media.read",
    "import.run",
    "export.run",
    "audit.read",
    "catalog.read_published",
    "catalog.read_customer",
    "catalog.read_internal",
    "configuration.evaluate",
    "product.write",
  ],
  product_editor: [
    "schema.read",
    "product.read_draft",
    "product.create",
    "product.update",
    "product.submit",
    "product.read_internal",
    "media.manage",
    "media.read",
    "catalog.read_published",
    "catalog.read_internal",
    "configuration.evaluate",
    "product.write",
  ],
  reviewer: [
    "schema.read",
    "product.read_draft",
    "product.submit",
    "product.publish",
    "product.read_internal",
    "media.read",
    "catalog.read_published",
    "catalog.read_internal",
    "configuration.evaluate",
    "audit.read",
  ],
  internal_viewer: [
    "schema.read",
    "product.read_draft",
    "product.read_internal",
    "media.read",
    "catalog.read_published",
    "catalog.read_internal",
    "configuration.evaluate",
  ],
  sales_user: [
    "catalog.read_published",
    "configuration.evaluate",
    "inquiry.create",
    "media.read",
  ],
  customer_user: [
    "catalog.read_published",
    "catalog.read_customer",
    "configuration.evaluate",
    "media.read",
    "inquiry.create",
  ],
  api_manager: [
    "token.manage",
    "catalog.read_published",
    "schema.read",
  ],
};

export type Audience = "public" | "customer" | "internal";

export type FieldError = {
  path: string;
  code: string;
  message: string;
};

export function permissionsForRoles(roles: string[]): Set<string> {
  const granted = new Set<string>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) {
      granted.add(permission);
    }
  }
  return granted;
}

export function hasPermission(roles: string[], permission: string): boolean {
  return permissionsForRoles(roles).has(permission);
}

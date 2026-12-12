import test from "node:test";
import assert from "node:assert/strict";
import { hasPermission, permissionsForRoles } from "@atlas/shared";
import { canReadPublishedAccess, type Principal } from "../src/auth";

test("product editor cannot manage tokens", () => {
  assert.equal(hasPermission(["product_editor"], "token.manage"), false);
  assert.equal(hasPermission(["product_editor"], "product.update"), true);
});

test("tenant owner receives token management", () => {
  assert.equal(permissionsForRoles(["tenant_owner"]).has("token.manage"), true);
});

test("customer user cannot read internal fields permission", () => {
  assert.equal(hasPermission(["customer_user"], "product.read_internal"), false);
  assert.equal(hasPermission(["customer_user"], "catalog.read_customer"), true);
});

const anonymous: Principal = {
  type: "anonymous",
  roles: [],
  permissions: new Set(),
  catalogIds: [],
  audience: "public",
};

const user: Principal = {
  type: "user",
  roles: ["customer_user"],
  permissions: permissionsForRoles(["customer_user"]),
  catalogIds: [],
  audience: "customer",
  tenantId: "t1",
};

test("anonymous can read public catalog + public product", () => {
  assert.equal(canReadPublishedAccess(anonymous, "public", "public"), true);
});

test("anonymous cannot read authenticated product in public catalog", () => {
  assert.equal(canReadPublishedAccess(anonymous, "public", "authenticated"), false);
});

test("anonymous cannot read authenticated catalog", () => {
  assert.equal(canReadPublishedAccess(anonymous, "authenticated", "public"), false);
});

test("signed-in user can read authenticated product in public catalog", () => {
  assert.equal(canReadPublishedAccess(user, "public", "authenticated"), true);
});

test("customer can read customer_group product", () => {
  assert.equal(canReadPublishedAccess(user, "public", "customer_group"), true);
});

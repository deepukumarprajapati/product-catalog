import test from "node:test";
import assert from "node:assert/strict";
import { hasPermission, permissionsForRoles } from "@atlas/shared";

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

import test from "node:test";
import assert from "node:assert/strict";
import {
  comparePlannedToIdentifier,
  evaluateProduct,
  explodeAndEvaluate,
  normalizeValues,
} from "@atlas/form-engine";
import { validateSchema, type SchemaDefinition } from "@atlas/schema";
import { explodeWithSchemes } from "@atlas/identity-engine";

const schema: SchemaDefinition = {
  schemaFormat: 1,
  familyKey: "test",
  title: "Test",
  sections: [],
  fields: [
    { key: "fe_ports", type: "select", label: "Ports", required: true, defaultValue: "04", options: [{ code: "04", label: "4" }, { code: "08", label: "8" }] },
    { key: "hardware_type", type: "select", label: "Hardware", defaultValue: "0", options: [{ code: "0", label: "Standard" }, { code: "2", label: "PoE" }] },
    {
      key: "interfaces",
      type: "group",
      label: "Interfaces",
      fields: [{ key: "management", type: "group", label: "Management", fields: [{ key: "connector", type: "text", label: "Connector", defaultValue: "USB-C" }] }],
    },
    {
      key: "port_groups",
      type: "repeat",
      label: "Port groups",
      fields: [
        { key: "quantity", type: "integer", label: "Quantity", required: true, defaultValue: 4 },
        { key: "media_rows", type: "table", label: "Media", columns: [{ key: "media", type: "text", label: "Media", required: true }] },
        { key: "options", type: "group", label: "Options", fields: [{ key: "poe", type: "boolean", label: "PoE" }] },
      ],
    },
    { key: "notes", type: "textarea", label: "Notes", visibility: "internal", defaultValue: "secret" },
  ],
  rules: [{ key: "poe", when: 'hardware_type == "0"', target: "hardware_type", effect: "disableOption", optionCode: "2" }],
  formulas: [{ key: "ports", expression: "number(fe_ports)" }],
  identifierSchemes: [
    {
      kind: "order_code",
      mode: "segments",
      explodeEnabled: true,
      segments: [{ key: "fe_ports", source: "field", path: "fe_ports", width: 2, required: true }],
    },
  ],
  detailLayout: [{ key: "main", label: "Details", rows: [{ label: "Ports", formulaKey: "ports" }, { label: "Notes", path: "notes" }] }],
};

test("validates nested schema", () => {
  assert.equal(validateSchema(schema).length, 0);
});

test("normalizes nested and repeated values", () => {
  const result = normalizeValues(schema, {
    fe_ports: "04",
    hardware_type: "0",
    interfaces: { management: { connector: "USB-C" } },
    port_groups: [{ quantity: 4, media_rows: [{ media: "Twisted pair" }], options: { poe: false } }],
    notes: "secret",
  });
  assert.equal(result.errors.length, 0);
  assert.equal((result.values.interfaces as { management: { connector: string } }).management.connector, "USB-C");
});

test("disables incompatible options and calculates ports", () => {
  const result = evaluateProduct(schema, { fe_ports: "08", hardware_type: "0" }, { audience: "internal" });
  const poe = result.fields.hardware_type.options?.find((item) => item.code === "2");
  assert.equal(poe?.disabled, true);
  assert.equal(result.calculated.ports, 8);
  assert.equal(result.identifiers.order_code.value, "08");
});

test("hides internal fields from public evaluation", () => {
  const result = evaluateProduct(schema, { fe_ports: "04", hardware_type: "0", notes: "secret" }, { audience: "public" });
  assert.equal(result.values.notes, undefined);
  assert.equal(result.details[0].rows.some((row) => row.label === "Notes"), false);
});

test("explodes an order code", () => {
  const exploded = explodeWithSchemes(schema, "08", { fe_ports: "04" });
  assert.equal(exploded.ok, true);
  assert.equal(exploded.values.fe_ports, "08");
  const evaluated = explodeAndEvaluate(schema, "08", {}, { audience: "internal" });
  assert.equal(evaluated.values.fe_ports, "08");
});

test("reports nested validation paths", () => {
  const result = evaluateProduct(schema, {
    fe_ports: "04",
    port_groups: [{ quantity: null, media_rows: [{ media: "" }], options: { poe: false } }],
  }, { audience: "internal" });
  assert.equal(result.errors.some((error) => error.path === "port_groups[0].media_rows[0].media"), true);
});

test("topology resolve: ID first returns applied with no alert", () => {
  const fromId = explodeAndEvaluate(schema, "08", {}, { audience: "internal" });
  const result = comparePlannedToIdentifier(schema, undefined, fromId.values);
  assert.equal(result.status, "applied");
  assert.equal(result.alert, false);
  assert.equal(fromId.values.fe_ports, "08");
});

test("topology resolve: matching planned config returns matched", () => {
  const fromId = explodeAndEvaluate(schema, "08", {}, { audience: "internal" });
  const result = comparePlannedToIdentifier(schema, { fe_ports: "08", hardware_type: "0" }, fromId.values);
  assert.equal(result.status, "matched");
  assert.equal(result.alert, false);
});

test("topology resolve: conflicting planned config returns mismatched alert", () => {
  const fromId = explodeAndEvaluate(schema, "08", {}, { audience: "internal" });
  const result = comparePlannedToIdentifier(schema, { fe_ports: "04", hardware_type: "0" }, fromId.values);
  assert.equal(result.status, "mismatched");
  assert.equal(result.alert, true);
  assert.equal(result.mismatches.some((item) => item.path === "fe_ports"), true);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  comparePlannedToIdentifier,
  evaluateProduct,
  explodeAndEvaluate,
  normalizeValues,
} from "@atlas/form-engine";
import { validateSchema, type SchemaDefinition } from "@atlas/schema";
import { explodeWithSchemes, generateIdentifier } from "@atlas/identity-engine";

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

const prefixSchema: SchemaDefinition = {
  schemaFormat: 1,
  familyKey: "prefixed",
  title: "Prefixed",
  sections: [],
  fields: [
    { key: "prefix", type: "text", label: "Code prefix", required: true },
    { key: "part_number", type: "text", label: "Part no." },
    { key: "series", type: "select", label: "Series", options: [{ code: "HDR", label: "HDR - Heavy duty rail" }, { code: "CMP", label: "Compact" }] },
  ],
  identifierSchemes: [
    { kind: "commercial_name", mode: "template", template: "{prefix}{series}-{part_number}", primary: true },
    { kind: "part_number", mode: "template", template: "{part_number}" },
  ],
  rules: [],
  formulas: [],
  detailLayout: [],
};

test("template identifier explains each code segment", () => {
  const result = generateIdentifier(prefixSchema.identifierSchemes![0], { prefix: "ABV", series: "HDR", part_number: "343" }, {}, prefixSchema);
  assert.equal(result.status, "resolved");
  assert.equal(result.value, "ABVHDR-343");
  assert.deepEqual(result.parts, [
    { key: "prefix", value: "ABV", meaning: "Code prefix: ABV" },
    { key: "series", value: "HDR", meaning: "Series: Heavy duty rail" },
    { key: "part_number", value: "343", meaning: "Part no.: 343" },
  ]);
});

test("template identifier reports missing values as partial", () => {
  const result = generateIdentifier(prefixSchema.identifierSchemes![0], { prefix: "ABV", series: "CMP" }, {}, prefixSchema);
  assert.equal(result.status, "partial");
  assert.deepEqual(result.missingPaths, ["part_number"]);
});

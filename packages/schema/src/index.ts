import type { Audience, FieldError } from "@atlas/shared";

export type FieldType =
  | "text"
  | "textarea"
  | "rich_text"
  | "description"
  | "number"
  | "integer"
  | "decimal"
  | "unit_value"
  | "range"
  | "boolean"
  | "select"
  | "multi_select"
  | "radio"
  | "date"
  | "datetime"
  | "email"
  | "url"
  | "color"
  | "currency"
  | "hidden"
  | "calculated"
  | "reference"
  | "file"
  | "image"
  | "image_gallery"
  | "table"
  | "group"
  | "repeat";

export type FieldVisibility = Audience;

export interface FieldOption {
  code: string;
  label: string;
  description?: string;
  disabledWhen?: string;
  hiddenWhen?: string;
  metadata?: Record<string, unknown>;
}

export interface FieldFlags {
  listable?: boolean;
  searchable?: boolean;
  filterable?: boolean;
  comparable?: boolean;
  exportable?: boolean;
}

export interface FieldDef {
  key: string;
  type: FieldType;
  label: string;
  helpText?: string;
  description?: string;
  placeholder?: string;
  defaultValue?: unknown;
  required?: boolean;
  readOnly?: boolean;
  visibility?: FieldVisibility;
  flags?: FieldFlags;
  validation?: {
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    min?: number;
    max?: number;
  };
  visibleWhen?: string;
  requiredWhen?: string;
  unit?: string;
  options?: FieldOption[];
  fields?: FieldDef[];
  columns?: FieldDef[];
  minItems?: number;
  maxItems?: number;
  minRows?: number;
  maxRows?: number;
  itemLabel?: string;
  configure?: boolean;
  formulaKey?: string;
  expression?: string;
}

export interface ConstraintRule {
  key: string;
  when: string;
  target: string;
  effect:
    | "show"
    | "hide"
    | "enable"
    | "disable"
    | "require"
    | "preset"
    | "error"
    | "disableOption"
    | "hideOption";
  optionCode?: string;
  value?: unknown;
  message?: string;
  priority?: number;
}

export interface FormulaDef {
  key: string;
  expression: string;
  fieldKey?: string;
}

export interface IdentifierSegment {
  key: string;
  source: "field" | "literal" | "formula" | "map" | "sequence";
  path?: string;
  literal?: string;
  expression?: string;
  map?: Record<string, string>;
  mapKeyExpression?: string;
  prefix?: string;
  suffix?: string;
  separatorBefore?: string;
  includeWhen?: string;
  omitWhenEmpty?: boolean;
  meaningLabel?: string;
  meaningFrom?: "label" | "value";
  required?: boolean;
  width?: number;
  pad?: number;
  transform?: "upper" | "lower" | "pad";
  explodeAssign?: Record<string, Record<string, unknown>>;
}

export interface IdentifierScheme {
  kind: string;
  mode: "segments" | "template" | "expression" | "sequence" | "map";
  uniquenessScope?: "family" | "catalog" | "tenant";
  explodeEnabled?: boolean;
  allowOverride?: boolean;
  segments?: IdentifierSegment[];
  template?: string;
  expression?: string;
  sequenceName?: string;
  prefix?: string;
  pad?: number;
  map?: Record<string, string>;
  mapKeyExpression?: string;
  primary?: boolean;
}

export interface LookupTable {
  key: string;
  rows: Array<Record<string, unknown>>;
}

export interface DetailRow {
  label: string;
  path?: string;
  formulaKey?: string;
  value?: string;
  visibleWhen?: string;
  kind?: "text" | "table";
  tablePath?: string;
}

export interface DetailSection {
  key: string;
  label: string;
  rows: DetailRow[];
}

export interface SchemaSection {
  key: string;
  label: string;
  fields: string[];
}

export interface SchemaDefinition {
  schemaFormat: 1;
  familyKey: string;
  title: string;
  sections: SchemaSection[];
  fields: FieldDef[];
  rules: ConstraintRule[];
  formulas: FormulaDef[];
  identifierSchemes: IdentifierScheme[];
  lookups?: Record<string, LookupTable>;
  detailLayout: DetailSection[];
  listColumns?: string[];
}

export interface IndexedField {
  path: string;
  field: FieldDef;
  parentPath: string;
  depth: number;
}

const KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
const FIELD_TYPES = new Set<FieldType>([
  "text",
  "textarea",
  "rich_text",
  "description",
  "number",
  "integer",
  "decimal",
  "unit_value",
  "range",
  "boolean",
  "select",
  "multi_select",
  "radio",
  "date",
  "datetime",
  "email",
  "url",
  "color",
  "currency",
  "hidden",
  "calculated",
  "reference",
  "file",
  "image",
  "image_gallery",
  "table",
  "group",
  "repeat",
]);

export const SCHEMA_LIMITS = {
  maxDepth: 5,
  maxFields: 500,
  maxRepeatItems: 100,
  maxTableRows: 200,
  maxFormulaDepth: 20,
};

export function indexFields(fields: FieldDef[], parentPath = "", depth = 1): IndexedField[] {
  const indexed: IndexedField[] = [];
  for (const field of fields ?? []) {
    const path = parentPath ? `${parentPath}.${field.key}` : field.key;
    indexed.push({ path, field, parentPath, depth });
    if (field.type === "group" && field.fields) {
      indexed.push(...indexFields(field.fields, path, depth + 1));
    }
    if (field.type === "repeat" && field.fields) {
      indexed.push(...indexFields(field.fields, `${path}[]`, depth + 1));
    }
    if (field.type === "table" && field.columns) {
      indexed.push(...indexFields(field.columns, `${path}[]`, depth + 1));
    }
  }
  return indexed;
}

function validateFieldList(fields: FieldDef[], parentPath: string, depth: number, errors: FieldError[], seenCount: { count: number }) {
  const keys = new Set<string>();
  if (depth > SCHEMA_LIMITS.maxDepth) {
    errors.push({ path: parentPath || "fields", code: "max_depth", message: "Schema nesting exceeds the supported depth." });
    return;
  }
  for (const field of fields ?? []) {
    seenCount.count += 1;
    const path = parentPath ? `${parentPath}.${field.key}` : field.key;
    if (!field.key || !KEY_PATTERN.test(field.key)) {
      errors.push({ path, code: "invalid_key", message: "Field keys must use lowercase letters, digits, and underscores." });
    }
    if (keys.has(field.key)) {
      errors.push({ path, code: "duplicate_key", message: "Field keys must be unique within the same container." });
    }
    keys.add(field.key);
    if (!FIELD_TYPES.has(field.type)) {
      errors.push({ path, code: "invalid_type", message: `Unsupported field type ${field.type}.` });
    }
    if (!field.label) {
      errors.push({ path, code: "missing_label", message: "Each field needs a label." });
    }
    if ((field.type === "select" || field.type === "radio" || field.type === "multi_select") && !(field.options ?? []).length) {
      errors.push({ path, code: "missing_options", message: "Choice fields need at least one option." });
    }
    if (field.type === "group") {
      if (!field.fields?.length) {
        errors.push({ path, code: "empty_group", message: "Nested forms need at least one field." });
      } else {
        validateFieldList(field.fields, path, depth + 1, errors, seenCount);
      }
    }
    if (field.type === "repeat") {
      const maxItems = field.maxItems ?? SCHEMA_LIMITS.maxRepeatItems;
      if (maxItems > SCHEMA_LIMITS.maxRepeatItems) {
        errors.push({ path, code: "max_items", message: "Repeatable groups cannot exceed 100 items." });
      }
      if (!field.fields?.length) {
        errors.push({ path, code: "empty_repeat", message: "Repeatable groups need item fields." });
      } else {
        validateFieldList(field.fields, `${path}[]`, depth + 1, errors, seenCount);
      }
    }
    if (field.type === "table") {
      const maxRows = field.maxRows ?? SCHEMA_LIMITS.maxTableRows;
      if (maxRows > SCHEMA_LIMITS.maxTableRows) {
        errors.push({ path, code: "max_rows", message: "Tables cannot exceed 200 rows." });
      }
      if (!field.columns?.length) {
        errors.push({ path, code: "empty_table", message: "Tables need at least one column." });
      } else {
        validateFieldList(field.columns, `${path}[]`, depth + 1, errors, seenCount);
      }
    }
  }
}

export function validateSchema(definition: SchemaDefinition): FieldError[] {
  const errors: FieldError[] = [];
  if (!definition || definition.schemaFormat !== 1) {
    errors.push({ path: "schemaFormat", code: "invalid_format", message: "Schema format 1 is required." });
    return errors;
  }
  if (!definition.familyKey || !definition.title) {
    errors.push({ path: "title", code: "required", message: "Schema title and family key are required." });
  }
  if (!Array.isArray(definition.fields) || definition.fields.length === 0) {
    errors.push({ path: "fields", code: "required", message: "A schema needs at least one field." });
    return errors;
  }
  const seenCount = { count: 0 };
  validateFieldList(definition.fields, "", 1, errors, seenCount);
  if (seenCount.count > SCHEMA_LIMITS.maxFields) {
    errors.push({ path: "fields", code: "max_fields", message: "A schema cannot exceed 500 fields." });
  }
  const indexed = new Set(indexFields(definition.fields).map((item) => item.path.replaceAll("[]", "")));
  for (const section of definition.sections ?? []) {
    for (const key of section.fields ?? []) {
      if (!definition.fields.some((field) => field.key === key) && !indexed.has(key)) {
        errors.push({ path: `sections.${section.key}`, code: "unknown_field", message: `Section references unknown field ${key}.` });
      }
    }
  }
  return errors;
}

export function findField(fields: FieldDef[], path: string): FieldDef | undefined {
  const parts = path.replace(/\[\d+\]/g, "").split(".").filter(Boolean);
  let current = fields;
  let found: FieldDef | undefined;
  for (const part of parts) {
    found = current.find((field) => field.key === part);
    if (!found) return undefined;
    current = found.fields ?? found.columns ?? [];
  }
  return found;
}

export function walkFields(fields: FieldDef[], visitor: (field: FieldDef, path: string) => void, parentPath = "") {
  for (const field of fields ?? []) {
    const path = parentPath ? `${parentPath}.${field.key}` : field.key;
    visitor(field, path);
    if (field.fields) walkFields(field.fields, visitor, path);
    if (field.columns) walkFields(field.columns, visitor, path);
  }
}

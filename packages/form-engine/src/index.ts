import type { FieldDef, SchemaDefinition } from "@atlas/schema";
import { SCHEMA_LIMITS } from "@atlas/schema";
import type { Audience, FieldError } from "@atlas/shared";
import { applyConstraints, runFormulas, type FieldState } from "@atlas/calc-engine";
import { explodeWithSchemes, generateIdentifiers, type IdentifierResult } from "@atlas/identity-engine";
import { filterValuesForAudience, projectDetails, type ProjectedSection } from "@atlas/detail-projection";

export interface EvaluationResult {
  completion: "incomplete" | "invalid" | "complete" | "matched";
  values: Record<string, unknown>;
  calculated: Record<string, unknown>;
  fields: Record<string, FieldState>;
  identifiers: Record<string, IdentifierResult>;
  details: ProjectedSection[];
  errors: FieldError[];
  warnings: string[];
}

function isEmpty(value: unknown): boolean {
  return value == null || value === "" || (Array.isArray(value) && value.length === 0);
}

export function defaultValueFor(field: FieldDef): unknown {
  if (field.defaultValue !== undefined) return structuredClone(field.defaultValue);
  switch (field.type) {
    case "boolean":
      return false;
    case "multi_select":
    case "image_gallery":
      return [];
    case "table":
      return Array.from({ length: field.minRows ?? 0 }, () => defaultObject(field.columns ?? []));
    case "repeat":
      return Array.from({ length: field.minItems ?? 0 }, () => defaultObject(field.fields ?? []));
    case "group":
      return defaultObject(field.fields ?? []);
    case "number":
    case "integer":
    case "decimal":
      return null;
    case "range":
      return { min: null, max: null, unit: field.unit ?? "" };
    case "unit_value":
      return { value: null, unit: field.unit ?? "" };
    default:
      return "";
  }
}

export function defaultObject(fields: FieldDef[]): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of fields) values[field.key] = defaultValueFor(field);
  return values;
}

export function defaultValues(definition: SchemaDefinition): Record<string, unknown> {
  return defaultObject(definition.fields);
}

function normalizeField(field: FieldDef, value: unknown, path: string, errors: FieldError[]): unknown {
  if (value === undefined || value === null) return defaultValueFor(field);
  switch (field.type) {
    case "text":
    case "textarea":
    case "rich_text":
    case "description":
    case "email":
    case "url":
    case "color":
    case "date":
    case "datetime":
    case "select":
    case "radio":
    case "reference":
    case "file":
    case "image":
    case "hidden":
      return typeof value === "string" ? value.trim() : String(value);
    case "number":
    case "integer":
    case "decimal":
      if (value === "") return null;
      if (typeof value === "number") return value;
      if (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value))) return Number(value);
      errors.push({ path, code: "type", message: `${field.label} must be a number.` });
      return value;
    case "boolean":
      return value === true || value === "true" || value === "on" || value === 1;
    case "multi_select":
    case "image_gallery":
      return Array.isArray(value) ? value.map(String) : [];
    case "group": {
      const source = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
      return normalizeObject(field.fields ?? [], source, path, errors);
    }
    case "repeat": {
      if (!Array.isArray(value)) {
        errors.push({ path, code: "type", message: `${field.label} must be a list.` });
        return [];
      }
      if (value.length > (field.maxItems ?? SCHEMA_LIMITS.maxRepeatItems)) {
        errors.push({ path, code: "max_items", message: `${field.label} has too many items.` });
      }
      return value.map((item, index) => {
        const source = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        const normalized = normalizeObject(field.fields ?? [], source, `${path}[${index}]`, errors);
        if (!normalized.itemId) normalized.itemId = source.itemId ?? `item_${index + 1}`;
        return normalized;
      });
    }
    case "table": {
      if (!Array.isArray(value)) {
        errors.push({ path, code: "type", message: `${field.label} must be a table.` });
        return [];
      }
      if (value.length > (field.maxRows ?? SCHEMA_LIMITS.maxTableRows)) {
        errors.push({ path, code: "max_rows", message: `${field.label} has too many rows.` });
      }
      return value.map((item, index) => {
        const source = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        return normalizeObject(field.columns ?? [], source, `${path}[${index}]`, errors);
      });
    }
    default:
      return value;
  }
}

function normalizeObject(fields: FieldDef[], source: Record<string, unknown>, parentPath: string, errors: FieldError[]): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  const known = new Set(fields.map((field) => field.key));
  for (const key of Object.keys(source)) {
    if (!known.has(key) && key !== "itemId") {
      errors.push({ path: parentPath ? `${parentPath}.${key}` : key, code: "unknown_field", message: `Unknown field ${key}.` });
    }
  }
  for (const field of fields) {
    const path = parentPath ? `${parentPath}.${field.key}` : field.key;
    next[field.key] = normalizeField(field, source[field.key], path, errors);
  }
  if (source.itemId) next.itemId = source.itemId;
  return next;
}

export function normalizeValues(definition: SchemaDefinition, input: Record<string, unknown> | null | undefined): { values: Record<string, unknown>; errors: FieldError[] } {
  const errors: FieldError[] = [];
  const values = normalizeObject(definition.fields, input ?? {}, "", errors);
  return { values, errors };
}

function validateField(field: FieldDef, value: unknown, path: string, state: FieldState | undefined, errors: FieldError[]) {
  if (state && !state.visible) return;
  const required = state?.required ?? Boolean(field.required);
  if (required && isEmpty(value) && field.type !== "boolean" && field.type !== "calculated") {
    errors.push({ path, code: "required", message: `${field.label} is required.` });
    return;
  }
  if (isEmpty(value) && field.type !== "boolean") return;
  if (typeof value === "string") {
    if (field.validation?.minLength != null && value.length < field.validation.minLength) {
      errors.push({ path, code: "minLength", message: `${field.label} is too short.` });
    }
    if (field.validation?.maxLength != null && value.length > field.validation.maxLength) {
      errors.push({ path, code: "maxLength", message: `${field.label} is too long.` });
    }
    if (field.validation?.pattern && !new RegExp(field.validation.pattern).test(value)) {
      errors.push({ path, code: "pattern", message: `${field.label} has an invalid format.` });
    }
    if (field.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors.push({ path, code: "email", message: `${field.label} must be an email address.` });
    }
    if (field.type === "url" && value && !/^https?:\/\//i.test(value)) {
      errors.push({ path, code: "url", message: `${field.label} must be a URL.` });
    }
  }
  if (typeof value === "number") {
    if (field.type === "integer" && !Number.isInteger(value)) {
      errors.push({ path, code: "integer", message: `${field.label} must be a whole number.` });
    }
    if (field.validation?.min != null && value < field.validation.min) {
      errors.push({ path, code: "min", message: `${field.label} is below the minimum.` });
    }
    if (field.validation?.max != null && value > field.validation.max) {
      errors.push({ path, code: "max", message: `${field.label} is above the maximum.` });
    }
  }
  if ((field.type === "select" || field.type === "radio") && field.options && value) {
    const option = state?.options?.find((item) => item.code === String(value)) ?? field.options.find((item) => item.code === String(value));
    if (!field.options.some((item) => item.code === String(value))) {
      errors.push({ path, code: "option", message: `${field.label} has an unknown option.` });
    } else if (option && "disabled" in option && option.disabled) {
      errors.push({ path, code: "disabled_option", message: `${field.label} uses an unavailable option.` });
    }
  }
  if (field.type === "group" && value && typeof value === "object") {
    for (const child of field.fields ?? []) {
      validateField(child, (value as Record<string, unknown>)[child.key], `${path}.${child.key}`, undefined, errors);
    }
  }
  if (field.type === "repeat" && Array.isArray(value)) {
    if (field.minItems != null && value.length < field.minItems) {
      errors.push({ path, code: "min_items", message: `${field.label} needs more items.` });
    }
    value.forEach((item, index) => {
      for (const child of field.fields ?? []) {
        validateField(child, (item as Record<string, unknown>)[child.key], `${path}[${index}].${child.key}`, undefined, errors);
      }
    });
  }
  if (field.type === "table" && Array.isArray(value)) {
    value.forEach((item, index) => {
      for (const column of field.columns ?? []) {
        validateField(column, (item as Record<string, unknown>)[column.key], `${path}[${index}].${column.key}`, undefined, errors);
      }
    });
  }
}

export function validateValues(definition: SchemaDefinition, values: Record<string, unknown>, states: Record<string, FieldState>): FieldError[] {
  const errors: FieldError[] = [];
  for (const field of definition.fields) {
    validateField(field, values[field.key], field.key, states[field.key], errors);
  }
  return errors;
}

export function evaluateProduct(
  definition: SchemaDefinition,
  input: Record<string, unknown> | null | undefined,
  options: { audience?: Audience; sequences?: Record<string, string>; matched?: boolean } = {},
): EvaluationResult {
  const audience = options.audience ?? "internal";
  const normalized = normalizeValues(definition, input);
  const constrained = applyConstraints(definition, normalized.values);
  const formulas = runFormulas(definition, constrained.values);
  const validation = validateValues(definition, constrained.values, constrained.states);
  const errors = [...normalized.errors, ...constrained.errors, ...formulas.errors, ...validation];
  const identifiers = generateIdentifiers(definition, constrained.values, formulas.calculated, options.sequences);
  const details = projectDetails(definition, constrained.values, { ...formulas.calculated, ...identifierDisplays(identifiers) }, audience);
  const hardErrors = errors.filter((error) => error.code !== "required");
  const missingRequired = validation.some((error) => error.code === "required");
  const identifierPartial = Object.values(identifiers).some((item) => item.status === "partial" || item.status === "error");
  let completion: EvaluationResult["completion"] = "complete";
  if (hardErrors.length) completion = "invalid";
  else if (missingRequired || identifierPartial) completion = "incomplete";
  else if (options.matched) completion = "matched";

  const visibleValues = audience === "internal" ? constrained.values : filterValuesForAudience(definition, constrained.values, audience);
  return {
    completion,
    values: visibleValues,
    calculated: formulas.calculated,
    fields: constrained.states,
    identifiers,
    details,
    errors,
    warnings: [],
  };
}

function identifierDisplays(identifiers: Record<string, IdentifierResult>): Record<string, unknown> {
  const display: Record<string, unknown> = {};
  for (const [kind, result] of Object.entries(identifiers)) {
    display[kind] = result.value;
    display[`identifier_${kind}`] = result.value;
  }
  return display;
}

export function resetValues(definition: SchemaDefinition, current: Record<string, unknown>, path?: string): Record<string, unknown> {
  const defaults = defaultValues(definition);
  if (!path) return defaults;
  const field = definition.fields.find((item) => item.key === path);
  if (!field) return current;
  return { ...current, [path]: defaultValueFor(field) };
}

export function explodeAndEvaluate(
  definition: SchemaDefinition,
  identifier: string,
  current: Record<string, unknown>,
  options: { audience?: Audience; sequences?: Record<string, string> } = {},
): EvaluationResult & { explodeError?: string } {
  const exploded = explodeWithSchemes(definition, identifier, current);
  if (!exploded.ok) {
    const evaluated = evaluateProduct(definition, current, options);
    return { ...evaluated, explodeError: exploded.message, errors: [...evaluated.errors, { path: "identifier", code: "explode", message: exploded.message ?? "Identifier could not be expanded." }] };
  }
  return evaluateProduct(definition, exploded.values, options);
}

export type ResolveStatus = "applied" | "matched" | "mismatched" | "unresolved";

export type ResolveMismatch = {
  path: string;
  label: string;
  planned: unknown;
  fromIdentifier: unknown;
};

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a == null && b == null) return true;
  if (typeof a === "number" && typeof b === "string" && a === Number(b)) return true;
  if (typeof b === "number" && typeof a === "string" && b === Number(a)) return true;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** True when the planner sent an explicit plannedValues object (ID was applied after planning). */
export function hasMeaningfulPlannedValues(plannedValues?: Record<string, unknown> | null): boolean {
  return !!plannedValues && Object.keys(plannedValues).length > 0;
}

function readPath(values: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let cursor: unknown = values;
  for (const part of parts) {
    if (!cursor || typeof cursor !== "object" || Array.isArray(cursor)) return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}

function collectPlannedPaths(fields: FieldDef[], plannedValues: Record<string, unknown>, prefix = ""): Array<{ path: string; label: string }> {
  const rows: Array<{ path: string; label: string }> = [];
  for (const field of fields) {
    if (!(field.key in plannedValues)) continue;
    if (field.readOnly || field.formulaKey || field.expression || field.configure === false) continue;
    const path = prefix ? `${prefix}.${field.key}` : field.key;
    const value = plannedValues[field.key];
    if (field.type === "group" && value && typeof value === "object" && !Array.isArray(value)) {
      rows.push(...collectPlannedPaths(field.fields ?? [], value as Record<string, unknown>, path));
      continue;
    }
    rows.push({ path, label: field.label });
  }
  return rows;
}

export function comparePlannedToIdentifier(
  definition: SchemaDefinition,
  plannedValues: Record<string, unknown> | undefined,
  identifierValues: Record<string, unknown>,
): { status: Exclude<ResolveStatus, "unresolved">; mismatches: ResolveMismatch[]; alert: boolean; message?: string } {
  // ID-first: planner did not send prior node configuration.
  if (!hasMeaningfulPlannedValues(plannedValues)) {
    return {
      status: "applied",
      mismatches: [],
      alert: false,
      message: "Catalog ID applied. Use the returned values on the virtual node.",
    };
  }

  // Only compare fields the planner actually set — missing keys are not conflicts.
  const plannedPaths = collectPlannedPaths(definition.fields, plannedValues!);
  const mismatches: ResolveMismatch[] = [];

  for (const planned of plannedPaths) {
    const plannedValue = readPath(plannedValues!, planned.path);
    const fromIdentifier = readPath(identifierValues, planned.path);
    if (isEmpty(plannedValue) && isEmpty(fromIdentifier)) continue;
    if (!valuesEqual(plannedValue, fromIdentifier)) {
      mismatches.push({
        path: planned.path,
        label: planned.label,
        planned: plannedValue,
        fromIdentifier,
      });
    }
  }

  if (mismatches.length) {
    return {
      status: "mismatched",
      mismatches,
      alert: true,
      message: "Planned configuration does not match the applied catalog ID.",
    };
  }

  return {
    status: "matched",
    mismatches: [],
    alert: false,
    message: "Planned configuration matches the applied catalog ID.",
  };
}

export { defaultValues as createDefaultValues };

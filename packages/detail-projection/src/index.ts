import type { FieldDef, SchemaDefinition } from "@atlas/schema";
import { evaluateExpression, isTruthy, toDisplayString } from "@atlas/calc-engine";
import type { Audience } from "@atlas/shared";

export interface ProjectedRow {
  label: string;
  value: string;
  kind: "text" | "table";
  table?: Array<Record<string, string>>;
}

export interface ProjectedSection {
  key: string;
  label: string;
  rows: ProjectedRow[];
}

function canSee(visibility: FieldDef["visibility"] | undefined, audience: Audience): boolean {
  const level = visibility ?? "public";
  if (audience === "internal") return true;
  if (audience === "customer") return level === "public" || level === "customer";
  return level === "public";
}

export function formatFieldValue(field: FieldDef | undefined, value: unknown): string {
  if (value == null || value === "") return "";
  if (!field) return toDisplayString(value);
  if (field.type === "select" || field.type === "radio") {
    return field.options?.find((option) => option.code === String(value))?.label ?? String(value);
  }
  if (field.type === "multi_select" && Array.isArray(value)) {
    return value.map((item) => field.options?.find((option) => option.code === String(item))?.label ?? String(item)).join(", ");
  }
  if (field.type === "boolean") return value ? "Yes" : "No";
  if (field.type === "range" && typeof value === "object") {
    const range = value as { min?: unknown; max?: unknown; unit?: string };
    return `${range.min ?? ""} - ${range.max ?? ""}${range.unit ? ` ${range.unit}` : field.unit ? ` ${field.unit}` : ""}`.trim();
  }
  if (field.type === "unit_value" && typeof value === "object") {
    const unitValue = value as { value?: unknown; unit?: string };
    return `${unitValue.value ?? ""} ${unitValue.unit ?? field.unit ?? ""}`.trim();
  }
  if (Array.isArray(value)) return `${value.length} items`;
  if (typeof value === "object") return toDisplayString(value);
  return `${String(value)}${field.unit ? ` ${field.unit}` : ""}`;
}

function readPath(values: Record<string, unknown>, calculated: Record<string, unknown>, path: string): unknown {
  if (path in calculated) return calculated[path];
  if (path in values) return values[path];
  const parts = path.replace(/\[(\d+)\]/g, ".$1").split(".");
  let current: unknown = { ...values, ...calculated };
  for (const part of parts) {
    if (current == null) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function findField(fields: FieldDef[], key: string): FieldDef | undefined {
  for (const field of fields) {
    if (field.key === key) return field;
    if (field.fields) {
      const nested = findField(field.fields, key);
      if (nested) return nested;
    }
  }
  return undefined;
}

export function projectDetails(
  definition: SchemaDefinition,
  values: Record<string, unknown>,
  calculated: Record<string, unknown>,
  audience: Audience = "public",
): ProjectedSection[] {
  const sections: ProjectedSection[] = [];
  for (const section of definition.detailLayout ?? []) {
    const rows: ProjectedRow[] = [];
    for (const row of section.rows ?? []) {
      if (row.visibleWhen && !isTruthy(evaluateExpression(row.visibleWhen, { values, calculated, lookups: definition.lookups }))) {
        continue;
      }
      if (row.kind === "table" && row.tablePath) {
        const tableValue = readPath(values, calculated, row.tablePath);
        const table = Array.isArray(tableValue)
          ? tableValue.map((item) => {
              const record = item && typeof item === "object" ? (item as Record<string, unknown>) : { value: item };
              return Object.fromEntries(Object.entries(record).map(([key, cell]) => [key, toDisplayString(cell)]));
            })
          : [];
        if (!table.length) continue;
        rows.push({ label: row.label, value: "", kind: "table", table });
        continue;
      }
      const path = row.path ?? row.formulaKey ?? "";
      const field = path ? findField(definition.fields, path.split(".")[0] ?? path) : undefined;
      if (field && !canSee(field.visibility, audience)) continue;
      const raw = row.value ?? (row.formulaKey ? calculated[row.formulaKey] : path ? readPath(values, calculated, path) : "");
      const display = row.value ?? (row.formulaKey ? toDisplayString(raw) : formatFieldValue(field, raw));
      if (display === "" && raw == null) continue;
      rows.push({ label: row.label, value: display, kind: "text" });
    }
    if (rows.length) sections.push({ key: section.key, label: section.label, rows });
  }
  return sections;
}

export function filterValuesForAudience(definition: SchemaDefinition, values: Record<string, unknown>, audience: Audience): Record<string, unknown> {
  const filterFields = (fields: FieldDef[], source: Record<string, unknown>): Record<string, unknown> => {
    const next: Record<string, unknown> = {};
    for (const field of fields) {
      if (!canSee(field.visibility, audience)) continue;
      const value = source[field.key];
      if (field.type === "group" && value && typeof value === "object" && !Array.isArray(value)) {
        next[field.key] = filterFields(field.fields ?? [], value as Record<string, unknown>);
      } else if ((field.type === "repeat" || field.type === "table") && Array.isArray(value)) {
        next[field.key] = value.map((item) =>
          item && typeof item === "object" ? filterFields(field.fields ?? field.columns ?? [], item as Record<string, unknown>) : item,
        );
      } else if (value !== undefined) {
        next[field.key] = value;
      }
    }
    return next;
  };
  return filterFields(definition.fields, values ?? {});
}

export function listProjection(definition: SchemaDefinition, values: Record<string, unknown>, calculated: Record<string, unknown>): Record<string, string> {
  const columns = definition.listColumns?.length
    ? definition.listColumns
    : definition.fields.filter((field) => field.flags?.listable).map((field) => field.key);
  const result: Record<string, string> = {};
  for (const key of columns) {
    const field = definition.fields.find((item) => item.key === key);
    result[key] = formatFieldValue(field, key in calculated ? calculated[key] : values[key]);
  }
  return result;
}

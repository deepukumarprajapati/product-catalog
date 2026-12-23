import type { IdentifierScheme, IdentifierSegment, SchemaDefinition } from "@atlas/schema";
import { evaluateExpression, isTruthy, toDisplayString, type ExpressionContext } from "@atlas/calc-engine";

export interface IdentifierPart {
  key: string;
  value: string;
  meaning: string;
}

export interface IdentifierResult {
  kind: string;
  status: "resolved" | "partial" | "pending" | "error";
  value: string;
  parts: IdentifierPart[];
  missingPaths: string[];
  message?: string;
}

function expressionContext(values: Record<string, unknown>, calculated: Record<string, unknown>, definition?: SchemaDefinition): ExpressionContext {
  return { values, calculated, lookups: definition?.lookups };
}

function fieldLabel(definition: SchemaDefinition | undefined, path: string | undefined, value: string): string {
  if (!definition || !path) return value;
  const field = definition.fields.find((item) => item.key === path);
  const option = field?.options?.find((item) => item.code === value);
  return option?.label ?? value;
}

function transformSegment(raw: string, segment: IdentifierSegment): string {
  let value = raw;
  if (segment.transform === "upper") value = value.toUpperCase();
  if (segment.transform === "lower") value = value.toLowerCase();
  if (segment.pad || segment.transform === "pad") value = value.padStart(segment.pad ?? segment.width ?? value.length, "0");
  return `${segment.prefix ?? ""}${value}${segment.suffix ?? ""}`;
}

function resolveSegment(
  segment: IdentifierSegment,
  values: Record<string, unknown>,
  calculated: Record<string, unknown>,
  definition: SchemaDefinition | undefined,
  sequences: Record<string, string>,
): { value: string; missing: boolean; meaning: string } {
  const context = expressionContext(values, calculated, definition);
  if (segment.source === "literal") {
    const value = segment.literal ?? "";
    return { value, missing: false, meaning: segment.meaningLabel ?? value };
  }
  if (segment.source === "sequence") {
    const allocated = sequences[segment.key] ?? "";
    return { value: allocated, missing: !allocated, meaning: segment.meaningLabel ?? "Sequence" };
  }
  if (segment.source === "formula") {
    const value = toDisplayString(evaluateExpression(segment.expression ?? '""', context));
    return { value, missing: segment.required !== false && value === "", meaning: segment.meaningLabel ?? value };
  }
  if (segment.source === "map") {
    const key = toDisplayString(evaluateExpression(segment.mapKeyExpression ?? '""', context));
    const value = segment.map?.[key] ?? "";
    return { value, missing: segment.required !== false && value === "" && key !== "", meaning: segment.meaningLabel ?? value };
  }
  const raw = segment.path ? values[segment.path] ?? calculated[segment.path] : "";
  const value = raw == null ? "" : toDisplayString(raw);
  const meaning = segment.meaningFrom === "label" ? fieldLabel(definition, segment.path, value) : segment.meaningLabel ?? value;
  return { value, missing: Boolean(segment.required) && value === "", meaning };
}

export function generateIdentifier(
  scheme: IdentifierScheme,
  values: Record<string, unknown>,
  calculated: Record<string, unknown> = {},
  definition?: SchemaDefinition,
  sequences: Record<string, string> = {},
): IdentifierResult {
  try {
    if (scheme.mode === "sequence") {
      const allocated = sequences[scheme.sequenceName ?? scheme.kind] ?? sequences[scheme.kind] ?? "";
      if (!allocated) {
        return { kind: scheme.kind, status: "pending", value: "", parts: [], missingPaths: [], message: "Part number is allocated when the record is saved." };
      }
      const value = `${scheme.prefix ?? ""}${allocated.padStart(scheme.pad ?? 0, "0")}`;
      return { kind: scheme.kind, status: "resolved", value, parts: [{ key: "sequence", value, meaning: "Allocated number" }], missingPaths: [] };
    }
    if (scheme.mode === "map") {
      const key = toDisplayString(evaluateExpression(scheme.mapKeyExpression ?? '""', expressionContext(values, calculated, definition)));
      const value = scheme.map?.[key] ?? "";
      return {
        kind: scheme.kind,
        status: value ? "resolved" : "pending",
        value,
        parts: [{ key: "map", value, meaning: key }],
        missingPaths: [],
      };
    }
    if (scheme.mode === "expression") {
      const value = toDisplayString(evaluateExpression(scheme.expression ?? '""', expressionContext(values, calculated, definition)));
      return { kind: scheme.kind, status: value ? "resolved" : "partial", value, parts: [{ key: "expression", value, meaning: scheme.kind }], missingPaths: [] };
    }
    if (scheme.mode === "template") {
      const missingPaths: string[] = [];
      const parts: IdentifierPart[] = [];
      const value = (scheme.template ?? "").replace(/\{([a-z0-9_]+)\}/g, (_, key: string) => {
        const raw = values[key] ?? calculated[key];
        if (raw == null || raw === "") {
          missingPaths.push(key);
          return "";
        }
        const rendered = toDisplayString(raw);
        const field = definition?.fields.find((item) => item.key === key);
        const option = field?.options?.find((item) => item.code === rendered);
        let meaningText = option?.label ?? rendered;
        const escapedCode = rendered.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        meaningText = meaningText.replace(new RegExp(`^${escapedCode}\\s*[-–:]\\s*`, "i"), "");
        const meaning = field?.label ? `${field.label}: ${meaningText}` : meaningText;
        parts.push({ key, value: rendered, meaning });
        return rendered;
      });
      return { kind: scheme.kind, status: missingPaths.length ? "partial" : "resolved", value, parts, missingPaths };
    }

    const parts: IdentifierPart[] = [];
    const missingPaths: string[] = [];
    let output = "";
    let includedCount = 0;
    for (const segment of scheme.segments ?? []) {
      if (segment.includeWhen && !isTruthy(evaluateExpression(segment.includeWhen, expressionContext(values, calculated, definition)))) {
        continue;
      }
      const resolved = resolveSegment(segment, values, calculated, definition, sequences);
      if (resolved.missing) missingPaths.push(segment.path ?? segment.key);
      if (segment.omitWhenEmpty && resolved.value === "") continue;
      const rendered = transformSegment(resolved.value, segment);
      if (includedCount > 0 && segment.separatorBefore) output += segment.separatorBefore;
      else if (includedCount > 0 && segment.separatorBefore === undefined && scheme.segments?.[0]?.separatorBefore) {
        output += "";
      }
      if (includedCount > 0 && segment.separatorBefore) {
        // separator already applied
      }
      output += rendered;
      includedCount += 1;
      parts.push({ key: segment.key, value: rendered, meaning: resolved.meaning || segment.meaningLabel || rendered });
    }
    return {
      kind: scheme.kind,
      status: missingPaths.length ? "partial" : "resolved",
      value: output,
      parts,
      missingPaths,
    };
  } catch (error) {
    return {
      kind: scheme.kind,
      status: "error",
      value: "",
      parts: [],
      missingPaths: [],
      message: error instanceof Error ? error.message : "Identifier generation failed.",
    };
  }
}

export function generateIdentifiers(
  definition: SchemaDefinition,
  values: Record<string, unknown>,
  calculated: Record<string, unknown> = {},
  sequences: Record<string, string> = {},
): Record<string, IdentifierResult> {
  const result: Record<string, IdentifierResult> = {};
  for (const scheme of definition.identifierSchemes ?? []) {
    result[scheme.kind] = generateIdentifier(scheme, values, calculated, definition, sequences);
  }
  return result;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function explodeTemplate(
  template: string,
  input: string,
  current: Record<string, unknown>,
  definition?: SchemaDefinition,
): { values: Record<string, unknown>; ok: boolean; message?: string } {
  const tokenRegex = /\{([^}]+)\}/g;
  const tokens: Array<{ path: string; optionMap?: Map<string, string> }> = [];
  let pattern = "^";
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(template)) !== null) {
    pattern += escapeRegex(template.slice(lastIndex, match.index));
    const path = match[1].split("|")[0].trim();
    const field = definition?.fields?.find((f) => f.key === path);
    if (field?.options?.length) {
      const sorted = [...field.options].sort((a, b) => b.code.length - a.code.length);
      const optionMap = new Map(sorted.map((opt) => [opt.code.toLowerCase(), opt.code]));
      tokens.push({ path, optionMap });
      pattern += `(${sorted.map((opt) => escapeRegex(opt.code)).join("|")})`;
    } else {
      tokens.push({ path });
      pattern += "(.+?)";
    }
    lastIndex = match.index + match[0].length;
  }
  pattern += escapeRegex(template.slice(lastIndex)) + "$";
  if (!tokens.length) return { values: current, ok: false, message: "Template has no placeholders." };
  const matched = new RegExp(pattern, "i").exec(input);
  if (!matched) return { values: current, ok: false, message: "Identifier does not match template." };
  const next = { ...current };
  tokens.forEach((token, index) => {
    const raw = matched[index + 1];
    next[token.path] = token.optionMap?.get(raw.toLowerCase()) ?? raw;
  });
  return { values: next, ok: true };
}

export function explodeIdentifier(
  scheme: IdentifierScheme,
  input: string,
  current: Record<string, unknown> = {},
  definition?: SchemaDefinition,
): { values: Record<string, unknown>; ok: boolean; message?: string } {
  const source = (input ?? "").trim();
  if (!source) return { values: current, ok: false, message: "Enter an identifier to expand." };
  if (scheme.mode === "template" && scheme.template) {
    return explodeTemplate(scheme.template, source, current, definition);
  }
  if (scheme.mode !== "segments" || !scheme.explodeEnabled) {
    return { values: current, ok: false, message: "This identifier scheme cannot expand values." };
  }
  const next = { ...current };
  let remaining = source;
  const segments = scheme.segments ?? [];
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    if (segment.separatorBefore) {
      if (!remaining.startsWith(segment.separatorBefore) && index > 0) {
        return { values: current, ok: false, message: `Identifier does not match segment ${segment.key}.` };
      }
      if (remaining.startsWith(segment.separatorBefore)) remaining = remaining.slice(segment.separatorBefore.length);
    }
    let raw = "";
    if (segment.width) {
      raw = remaining.slice(0, segment.width);
      remaining = remaining.slice(segment.width);
    } else if (segment.source === "literal") {
      const literal = transformSegment(segment.literal ?? "", segment);
      if (!remaining.startsWith(literal) && !remaining.toLowerCase().startsWith(literal.toLowerCase())) {
        return { values: current, ok: false, message: `Identifier does not match ${segment.key}.` };
      }
      raw = remaining.slice(0, literal.length);
      remaining = remaining.slice(literal.length);
      continue;
    } else {
      const nextSegment = segments[index + 1];
      if (nextSegment?.separatorBefore) {
        const cut = remaining.indexOf(nextSegment.separatorBefore);
        raw = cut >= 0 ? remaining.slice(0, cut) : remaining;
        remaining = cut >= 0 ? remaining.slice(cut) : "";
      } else {
        raw = remaining;
        remaining = "";
      }
    }
    if (segment.prefix && raw.startsWith(segment.prefix)) raw = raw.slice(segment.prefix.length);
    if (segment.suffix && raw.endsWith(segment.suffix)) raw = raw.slice(0, -segment.suffix.length);
    if (segment.explodeAssign) {
      const assigned = segment.explodeAssign[raw] ?? segment.explodeAssign[raw.toUpperCase()];
      if (!assigned) return { values: current, ok: false, message: `Unknown value ${raw} for ${segment.key}.` };
      Object.assign(next, assigned);
      continue;
    }
    if (segment.source === "field" && segment.path) {
      next[segment.path] = raw;
    }
    if (segment.source === "map" && segment.path) {
      const reverse = Object.entries(segment.map ?? {}).find(([, value]) => value === raw);
      if (reverse) next[segment.path] = reverse[0];
    }
  }
  if (remaining.length > 0) {
    return { values: current, ok: false, message: "Identifier contains extra characters." };
  }
  return { values: next, ok: true };
}

function explodeCommercialName(definition: SchemaDefinition, input: string, current: Record<string, unknown>) {
  const ports = definition.lookups?.commercial_ports?.rows ?? [];
  const suffixes = definition.lookups?.commercial_suffixes?.rows ?? [];
  if (!ports.length) return { ok: false as const };
  const source = input.trim();
  const hyphen = source.indexOf("-");
  if (hyphen < 0) return { ok: false as const };
  let remaining = source.slice(hyphen + 1);
  const portRows = [...ports].sort((a, b) => String(b.key).length - String(a.key).length);
  const port = portRows.find((row) => remaining.toUpperCase().startsWith(String(row.key).toUpperCase()));
  if (!port) return { ok: false as const };
  remaining = remaining.slice(String(port.key).length);
  const suffixRows = [...suffixes].sort((a, b) => String(b.key).length - String(a.key).length);
  const suffix = suffixRows.find((row) => remaining.toUpperCase() === String(row.key).toUpperCase());
  if (!suffix && remaining !== "") return { ok: false as const };
  const next = { ...current };
  for (const [key, value] of Object.entries(port)) {
    if (key !== "key") next[key] = value;
  }
  if (suffix) {
    for (const [key, value] of Object.entries(suffix)) {
      if (key !== "key") next[key] = value;
    }
  } else {
    next.temperature_range = current.temperature_range ?? "S";
    next.approval_a = current.approval_a ?? "Y";
  }
  return { ok: true as const, values: next };
}

export function explodeWithSchemes(definition: SchemaDefinition, input: string, current: Record<string, unknown> = {}): { values: Record<string, unknown>; ok: boolean; message?: string } {
  const schemes = (definition.identifierSchemes ?? []).filter(
    (scheme) => scheme.explodeEnabled || (scheme.mode === "template" && Boolean(scheme.template)),
  );
  for (const scheme of schemes) {
    const exploded = explodeIdentifier(scheme, input, current, definition);
    if (exploded.ok) return exploded;
  }
  const commercial = explodeCommercialName(definition, input, current);
  if (commercial.ok) return { values: commercial.values, ok: true };
  return { values: current, ok: false, message: "No identifier scheme could expand this value." };
}

export function normalizeIdentifier(value: string, caseSensitive = false): string {
  const trimmed = value.trim();
  return caseSensitive ? trimmed : trimmed.toLowerCase();
}

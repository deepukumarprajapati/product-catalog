import type { ConstraintRule, FieldDef, FormulaDef, SchemaDefinition } from "@atlas/schema";
import type { FieldError } from "@atlas/shared";
import { evaluateExpression, identifiersIn, isTruthy, type ExpressionContext } from "./expression";

export { evaluateExpression, isTruthy, toDisplayString, identifiersIn } from "./expression";
export type { ExpressionContext } from "./expression";

export interface OptionState {
  code: string;
  label: string;
  disabled: boolean;
  hidden: boolean;
}

export interface FieldState {
  visible: boolean;
  required: boolean;
  disabled: boolean;
  readOnly: boolean;
  options?: OptionState[];
}

function contextFor(definition: SchemaDefinition, values: Record<string, unknown>, calculated: Record<string, unknown>): ExpressionContext {
  return {
    values,
    calculated,
    lookups: definition.lookups,
    meta: (fieldKey, metaKey) => {
      const field = findTopField(definition.fields, fieldKey);
      const selected = values[fieldKey];
      const option = field?.options?.find((item) => item.code === String(selected ?? ""));
      return option?.metadata?.[metaKey];
    },
  };
}

function findTopField(fields: FieldDef[], key: string): FieldDef | undefined {
  for (const field of fields) {
    if (field.key === key) return field;
    if (field.fields) {
      const nested = findTopField(field.fields, key);
      if (nested) return nested;
    }
  }
  return undefined;
}

function optionStates(field: FieldDef, values: Record<string, unknown>, calculated: Record<string, unknown>, definition: SchemaDefinition): OptionState[] {
  const context = contextFor(definition, values, calculated);
  return (field.options ?? []).map((option) => ({
    code: option.code,
    label: option.label,
    disabled: option.disabledWhen ? isTruthy(evaluateExpression(option.disabledWhen, context)) : false,
    hidden: option.hiddenWhen ? isTruthy(evaluateExpression(option.hiddenWhen, context)) : false,
  }));
}

export function collectFieldStates(definition: SchemaDefinition, values: Record<string, unknown>, calculated: Record<string, unknown> = {}): Record<string, FieldState> {
  const states: Record<string, FieldState> = {};
  const context = contextFor(definition, values, calculated);
  const visit = (fields: FieldDef[], prefix = "") => {
    for (const field of fields) {
      const path = prefix ? `${prefix}.${field.key}` : field.key;
      const visible = field.visibleWhen ? isTruthy(evaluateExpression(field.visibleWhen, context)) : true;
      const required = Boolean(field.required) || (field.requiredWhen ? isTruthy(evaluateExpression(field.requiredWhen, context)) : false);
      states[path] = {
        visible: field.type === "hidden" ? false : visible,
        required,
        disabled: false,
        readOnly: Boolean(field.readOnly) || field.type === "calculated",
        options: field.options ? optionStates(field, values, calculated, definition) : undefined,
      };
      if (field.fields) visit(field.fields, path);
    }
  };
  visit(definition.fields);
  return states;
}

export function applyConstraints(
  definition: SchemaDefinition,
  values: Record<string, unknown>,
  calculated: Record<string, unknown> = {},
): { values: Record<string, unknown>; states: Record<string, FieldState>; errors: FieldError[] } {
  const next = structuredClone(values);
  const states = collectFieldStates(definition, next, calculated);
  const errors: FieldError[] = [];
  const rules = [...(definition.rules ?? [])].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  for (const rule of rules) {
    const context = contextFor(definition, next, calculated);
    if (!isTruthy(evaluateExpression(rule.when, context))) continue;
    const state = states[rule.target] ?? {
      visible: true,
      required: false,
      disabled: false,
      readOnly: false,
    };
    states[rule.target] = state;
    applyRule(rule, state, next, errors);
  }
  return { values: next, states, errors };
}

function applyRule(rule: ConstraintRule, state: FieldState, values: Record<string, unknown>, errors: FieldError[]) {
  switch (rule.effect) {
    case "hide":
      state.visible = false;
      break;
    case "show":
      state.visible = true;
      break;
    case "disable":
      state.disabled = true;
      break;
    case "enable":
      state.disabled = false;
      break;
    case "require":
      state.required = true;
      break;
    case "preset":
      if (rule.target in values === false || values[rule.target] == null || values[rule.target] === "") {
        values[rule.target] = rule.value;
      }
      break;
    case "error":
      errors.push({ path: rule.target, code: "constraint", message: rule.message ?? "This combination is not allowed." });
      break;
    case "disableOption":
      if (state.options && rule.optionCode) {
        const option = state.options.find((item) => item.code === rule.optionCode);
        if (option) option.disabled = true;
      }
      break;
    case "hideOption":
      if (state.options && rule.optionCode) {
        const option = state.options.find((item) => item.code === rule.optionCode);
        if (option) option.hidden = true;
      }
      break;
  }
}

function formulaOrder(formulas: FormulaDef[]): FormulaDef[] {
  const keys = new Set(formulas.map((item) => item.key));
  const remaining = new Map(formulas.map((item) => [item.key, item]));
  const ordered: FormulaDef[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const visit = (key: string, stack: string[]) => {
    if (visited.has(key)) return;
    if (visiting.has(key)) {
      throw new Error(`Formula cycle detected: ${[...stack, key].join(" -> ")}`);
    }
    visiting.add(key);
    const formula = remaining.get(key);
    if (formula) {
      for (const dependency of identifiersIn(formula.expression)) {
        if (keys.has(dependency)) visit(dependency, [...stack, key]);
      }
      ordered.push(formula);
    }
    visiting.delete(key);
    visited.add(key);
  };

  for (const formula of formulas) visit(formula.key, []);
  return ordered;
}

export function detectFormulaCycle(formulas: FormulaDef[]): string | null {
  try {
    formulaOrder(formulas ?? []);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Formula cycle detected.";
  }
}

export function runFormulas(definition: SchemaDefinition, values: Record<string, unknown>): { calculated: Record<string, unknown>; errors: FieldError[] } {
  const calculated: Record<string, unknown> = {};
  const errors: FieldError[] = [];
  let ordered: FormulaDef[] = [];
  try {
    ordered = formulaOrder(definition.formulas ?? []);
  } catch (error) {
    errors.push({ path: "formulas", code: "cycle", message: error instanceof Error ? error.message : "Formula cycle detected." });
    return { calculated, errors };
  }
  if (ordered.length > 200) {
    errors.push({ path: "formulas", code: "too_many", message: "Too many formulas." });
  }
  for (const formula of ordered) {
    try {
      const result = evaluateExpression(formula.expression, contextFor(definition, values, calculated));
      calculated[formula.key] = result;
      if (formula.fieldKey) calculated[formula.fieldKey] = result;
    } catch (error) {
      calculated[formula.key] = null;
      errors.push({
        path: formula.fieldKey ?? formula.key,
        code: "formula",
        message: error instanceof Error ? error.message : "Formula failed.",
      });
    }
  }
  for (const field of definition.fields) {
    if (field.type === "calculated" && field.expression) {
      try {
        calculated[field.key] = evaluateExpression(field.expression, contextFor(definition, values, calculated));
      } catch (error) {
        errors.push({ path: field.key, code: "formula", message: error instanceof Error ? error.message : "Formula failed." });
      }
    }
  }
  return { calculated, errors };
}

"use client";

import { useMemo, useState } from "react";

export type SchemaField = {
  key: string;
  type: string;
  label: string;
  helpText?: string;
  description?: string;
  placeholder?: string;
  defaultValue?: unknown;
  required?: boolean;
  readOnly?: boolean;
  configure?: boolean;
  visibility?: string;
  unit?: string;
  expression?: string;
  formulaKey?: string;
  visibleWhen?: string;
  requiredWhen?: string;
  flags?: {
    listable?: boolean;
    searchable?: boolean;
    filterable?: boolean;
    comparable?: boolean;
    exportable?: boolean;
  };
  validation?: {
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    min?: number;
    max?: number;
  };
  options?: Array<{ code: string; label: string }>;
  fields?: SchemaField[];
  columns?: SchemaField[];
  itemLabel?: string;
  minItems?: number;
  maxItems?: number;
};

export type SchemaDefinition = {
  schemaFormat?: number;
  familyKey?: string;
  title?: string;
  sections?: Array<{ key: string; label: string; fields: string[] }>;
  fields: SchemaField[];
  rules?: unknown[];
  formulas?: unknown[];
  identifierSchemes?: unknown[];
  lookups?: Record<string, unknown>;
  detailLayout?: unknown[];
  listColumns?: string[];
  [key: string]: unknown;
};

export const FIELD_TYPES = [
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
] as const;

const OPTION_TYPES = new Set(["select", "multi_select", "radio"]);
const NESTED_TYPES = new Set(["group", "repeat"]);
const TABLE_TYPES = new Set(["table"]);
const NUMERIC_TYPES = new Set(["number", "integer", "decimal", "currency", "unit_value", "range"]);

function slugifyKey(label: string) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64) || "field";
}

function uniqueKey(base: string, fields: SchemaField[], ignoreIndex?: number) {
  let key = base || "field";
  let n = 2;
  while (fields.some((field, index) => index !== ignoreIndex && field.key === key)) {
    key = `${base}_${n}`;
    n += 1;
  }
  return key;
}

function defaultValueAsString(value: unknown) {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  return JSON.stringify(value);
}

function parseDefaultValue(type: string, raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (type === "boolean") return trimmed === "true" || trimmed === "1";
  if (NUMERIC_TYPES.has(type)) {
    const number = Number(trimmed);
    return Number.isFinite(number) ? number : trimmed;
  }
  if (type === "multi_select") {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed.split(",").map((part) => part.trim()).filter(Boolean);
    }
  }
  return raw;
}

function syncDefinition(definition: SchemaDefinition): SchemaDefinition {
  const fieldKeys = definition.fields.map((field) => field.key).filter(Boolean);
  const sections = definition.sections?.length
    ? definition.sections.map((section, index) =>
        index === 0
          ? { ...section, fields: fieldKeys }
          : {
              ...section,
              fields: section.fields.filter((key) => fieldKeys.includes(key)),
            },
      )
    : [{ key: "main", label: "Details", fields: fieldKeys }];

  const listColumns = (definition.listColumns ?? [])
    .filter((key) => fieldKeys.includes(key));
  const ensuredList = listColumns.length
    ? listColumns
    : definition.fields.filter((field) => field.flags?.listable).map((field) => field.key).slice(0, 4);

  return {
    ...definition,
    schemaFormat: definition.schemaFormat ?? 1,
    sections,
    listColumns: ensuredList.length ? ensuredList : fieldKeys.slice(0, 3),
    rules: definition.rules ?? [],
    formulas: definition.formulas ?? [],
    identifierSchemes: definition.identifierSchemes ?? [],
    lookups: definition.lookups ?? {},
    detailLayout: definition.detailLayout ?? [],
  };
}

function createField(type: string, fields: SchemaField[]): SchemaField {
  const label = `New ${type.replace(/_/g, " ")}`;
  const key = uniqueKey(slugifyKey(label), fields);
  const field: SchemaField = {
    key,
    type,
    label,
    required: false,
    flags: { searchable: true, comparable: true },
  };
  if (OPTION_TYPES.has(type)) {
    field.options = [
      { code: "option_a", label: "Option A" },
      { code: "option_b", label: "Option B" },
    ];
  }
  if (NESTED_TYPES.has(type)) {
    field.fields = [{ key: "item_name", type: "text", label: "Item name" }];
    field.itemLabel = "Item";
  }
  if (TABLE_TYPES.has(type)) {
    field.columns = [
      { key: "label", type: "text", label: "Label" },
      { key: "value", type: "text", label: "Value" },
    ];
  }
  if (type === "calculated") {
    field.expression = "";
    field.readOnly = true;
  }
  if (type === "unit_value") field.unit = "";
  return field;
}

type Props = {
  definition: SchemaDefinition;
  onChange: (next: SchemaDefinition) => void;
  showAdvancedJson?: boolean;
};

export function SchemaBuilder({ definition, onChange, showAdvancedJson = false }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(definition.fields.length ? 0 : null);
  const [newType, setNewType] = useState<string>("text");
  const [showJson, setShowJson] = useState(false);

  const fields = definition.fields ?? [];

  function setDefinition(next: SchemaDefinition) {
    onChange(syncDefinition(next));
  }

  function updateField(index: number, patch: Partial<SchemaField>) {
    const nextFields = fields.map((field, fieldIndex) => {
      if (fieldIndex !== index) return field;
      const merged = { ...field, ...patch };
      if (patch.key !== undefined) {
        merged.key = uniqueKey(slugifyKey(patch.key) || patch.key, fields, index);
      } else if (patch.label !== undefined && (!field.key || /^(new_|field_)/.test(field.key))) {
        merged.key = uniqueKey(slugifyKey(patch.label), fields, index);
      }
      return merged;
    });
    setDefinition({ ...definition, fields: nextFields });
  }

  function moveField(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setDefinition({ ...definition, fields: next });
    setOpenIndex(target);
  }

  function removeField(index: number) {
    const next = fields.filter((_, fieldIndex) => fieldIndex !== index);
    setDefinition({ ...definition, fields: next });
    setOpenIndex(null);
  }

  function addField() {
    const field = createField(newType, fields);
    const next = [...fields, field];
    setDefinition({ ...definition, fields: next });
    setOpenIndex(next.length - 1);
  }

  const jsonPreview = useMemo(() => JSON.stringify(definition, null, 2), [definition]);

  return (
    <div className="schema-builder">
      <div className="panel" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Schema details</h3>
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label className="field">
            <span className="field-label">Title</span>
            <input
              value={definition.title ?? ""}
              onChange={(event) => setDefinition({ ...definition, title: event.target.value })}
              placeholder="Family title"
            />
          </label>
          <label className="field">
            <span className="field-label">Family key</span>
            <input
              value={definition.familyKey ?? ""}
              onChange={(event) => setDefinition({ ...definition, familyKey: event.target.value })}
              placeholder="family-key"
            />
          </label>
        </div>
      </div>

      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Fields ({fields.length})</h3>
        <div className="row">
          <select value={newType} onChange={(event) => setNewType(event.target.value)} style={{ width: "auto", minWidth: 180 }}>
            {FIELD_TYPES.map((type) => (
              <option key={type} value={type}>{type.replace(/_/g, " ")}</option>
            ))}
          </select>
          <button className="primary" type="button" onClick={addField}>Add field</button>
        </div>
      </div>

      {fields.length === 0 ? (
        <p className="muted">No fields yet. Choose a type and click Add field.</p>
      ) : null}

      <div className="grid">
        {fields.map((field, index) => {
          const open = openIndex === index;
          return (
            <div className="field-card" key={`${field.key}-${index}`}>
              <div className="field-card-head">
                <button className="linkish" type="button" onClick={() => setOpenIndex(open ? null : index)}>
                  {open ? "▾" : "▸"} {field.label || field.key || `Field ${index + 1}`}
                </button>
                <span className="badge">{field.type}</span>
                {field.required ? <span className="badge">required</span> : null}
                <div className="row" style={{ marginLeft: "auto" }}>
                  <button className="secondary" type="button" onClick={() => moveField(index, -1)} disabled={index === 0}>Up</button>
                  <button className="secondary" type="button" onClick={() => moveField(index, 1)} disabled={index === fields.length - 1}>Down</button>
                  <button className="secondary" type="button" onClick={() => removeField(index)}>Remove</button>
                </div>
              </div>

              {open ? (
                <div className="field-card-body">
                  <div className="grid" style={{ gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                    <label className="field">
                      <span className="field-label">Field name (label)</span>
                      <input value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} />
                    </label>
                    <label className="field">
                      <span className="field-label">Key</span>
                      <input value={field.key} onChange={(event) => updateField(index, { key: event.target.value })} />
                    </label>
                    <label className="field">
                      <span className="field-label">Type</span>
                      <select
                        value={field.type}
                        onChange={(event) => {
                          const type = event.target.value;
                          const patch: Partial<SchemaField> = { type };
                          if (OPTION_TYPES.has(type) && !field.options?.length) {
                            patch.options = [{ code: "option_a", label: "Option A" }];
                          }
                          if (type === "calculated") patch.readOnly = true;
                          updateField(index, patch);
                        }}
                      >
                        {FIELD_TYPES.map((type) => (
                          <option key={type} value={type}>{type.replace(/_/g, " ")}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <label className="field">
                      <span className="field-label">Default value</span>
                      <input
                        value={defaultValueAsString(field.defaultValue)}
                        onChange={(event) => updateField(index, { defaultValue: parseDefaultValue(field.type, event.target.value) })}
                        placeholder="Default value"
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Placeholder</span>
                      <input
                        value={field.placeholder ?? ""}
                        onChange={(event) => updateField(index, { placeholder: event.target.value || undefined })}
                      />
                    </label>
                  </div>

                  <label className="field">
                    <span className="field-label">Help text</span>
                    <input
                      value={field.helpText ?? ""}
                      onChange={(event) => updateField(index, { helpText: event.target.value || undefined })}
                    />
                  </label>

                  <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <label className="field">
                      <span className="field-label">Visible when (condition)</span>
                      <input
                        value={field.visibleWhen ?? ""}
                        onChange={(event) => updateField(index, { visibleWhen: event.target.value || undefined })}
                        placeholder='e.g. values.port_count > 0'
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Required when (condition)</span>
                      <input
                        value={field.requiredWhen ?? ""}
                        onChange={(event) => updateField(index, { requiredWhen: event.target.value || undefined })}
                        placeholder='e.g. values.bypass == "yes"'
                      />
                    </label>
                  </div>

                  {(field.type === "unit_value" || field.type === "currency") ? (
                    <label className="field">
                      <span className="field-label">Unit</span>
                      <input
                        value={field.unit ?? ""}
                        onChange={(event) => updateField(index, { unit: event.target.value || undefined })}
                        placeholder="mm, V, W…"
                      />
                    </label>
                  ) : null}

                  {field.type === "calculated" ? (
                    <label className="field">
                      <span className="field-label">Expression</span>
                      <input
                        value={field.expression ?? ""}
                        onChange={(event) => updateField(index, { expression: event.target.value || undefined })}
                        placeholder="values.width * values.height"
                      />
                    </label>
                  ) : null}

                  <div className="row" style={{ gap: 16, margin: "8px 0 12px" }}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(field.required)}
                        onChange={(event) => updateField(index, { required: event.target.checked })}
                      />
                      Required
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(field.readOnly)}
                        onChange={(event) => updateField(index, { readOnly: event.target.checked })}
                      />
                      Read only
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(field.configure)}
                        onChange={(event) => updateField(index, { configure: event.target.checked })}
                      />
                      Configure
                    </label>
                    {(["listable", "searchable", "filterable", "comparable", "exportable"] as const).map((flag) => (
                      <label className="check" key={flag}>
                        <input
                          type="checkbox"
                          checked={Boolean(field.flags?.[flag])}
                          onChange={(event) =>
                            updateField(index, {
                              flags: { ...field.flags, [flag]: event.target.checked || undefined },
                            })
                          }
                        />
                        {flag}
                      </label>
                    ))}
                  </div>

                  <div className="grid" style={{ gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
                    <label className="field">
                      <span className="field-label">Min length</span>
                      <input
                        type="number"
                        value={field.validation?.minLength ?? ""}
                        onChange={(event) =>
                          updateField(index, {
                            validation: {
                              ...field.validation,
                              minLength: event.target.value ? Number(event.target.value) : undefined,
                            },
                          })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Max length</span>
                      <input
                        type="number"
                        value={field.validation?.maxLength ?? ""}
                        onChange={(event) =>
                          updateField(index, {
                            validation: {
                              ...field.validation,
                              maxLength: event.target.value ? Number(event.target.value) : undefined,
                            },
                          })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Min</span>
                      <input
                        type="number"
                        value={field.validation?.min ?? ""}
                        onChange={(event) =>
                          updateField(index, {
                            validation: {
                              ...field.validation,
                              min: event.target.value ? Number(event.target.value) : undefined,
                            },
                          })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Max</span>
                      <input
                        type="number"
                        value={field.validation?.max ?? ""}
                        onChange={(event) =>
                          updateField(index, {
                            validation: {
                              ...field.validation,
                              max: event.target.value ? Number(event.target.value) : undefined,
                            },
                          })
                        }
                      />
                    </label>
                  </div>

                  {OPTION_TYPES.has(field.type) ? (
                    <div className="nested-form">
                      <div className="repeat-head">
                        <strong>Options</strong>
                        <button
                          className="secondary"
                          type="button"
                          onClick={() =>
                            updateField(index, {
                              options: [...(field.options ?? []), { code: `option_${(field.options?.length ?? 0) + 1}`, label: "New option" }],
                            })
                          }
                        >
                          Add option
                        </button>
                      </div>
                      {(field.options ?? []).map((option, optionIndex) => (
                        <div className="row" key={`${option.code}-${optionIndex}`} style={{ marginBottom: 8 }}>
                          <input
                            placeholder="Code"
                            value={option.code}
                            onChange={(event) => {
                              const options = [...(field.options ?? [])];
                              options[optionIndex] = { ...option, code: event.target.value };
                              updateField(index, { options });
                            }}
                          />
                          <input
                            placeholder="Label"
                            value={option.label}
                            onChange={(event) => {
                              const options = [...(field.options ?? [])];
                              options[optionIndex] = { ...option, label: event.target.value };
                              updateField(index, { options });
                            }}
                          />
                          <button
                            className="secondary"
                            type="button"
                            onClick={() =>
                              updateField(index, {
                                options: (field.options ?? []).filter((_, i) => i !== optionIndex),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {showAdvancedJson ? (
        <div style={{ marginTop: 16 }}>
          <button className="linkish" type="button" onClick={() => setShowJson((value) => !value)}>
            {showJson ? "Hide" : "Show"} advanced JSON
          </button>
          {showJson ? (
            <textarea
              style={{ marginTop: 8, minHeight: 220, fontFamily: "Consolas, monospace" }}
              value={jsonPreview}
              onChange={(event) => {
                try {
                  const parsed = JSON.parse(event.target.value) as SchemaDefinition;
                  if (!Array.isArray(parsed.fields)) throw new Error("fields required");
                  onChange(syncDefinition(parsed));
                } catch {
                  // keep typing until valid
                }
              }}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

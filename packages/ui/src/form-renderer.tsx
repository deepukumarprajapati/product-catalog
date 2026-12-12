"use client";

import React from "react";
import type { EvaluationView, FormField } from "./types";

type Props = {
  fields: FormField[];
  values: Record<string, unknown>;
  evaluation?: EvaluationView;
  mode: "admin" | "configure" | "readonly";
  onChange: (values: Record<string, unknown>) => void;
};

function errorFor(evaluation: EvaluationView | undefined, path: string) {
  return evaluation?.errors?.find((error) => error.path === path)?.message;
}

function FieldControl({
  field,
  path,
  value,
  evaluation,
  mode,
  onValue,
}: {
  field: FormField;
  path: string;
  value: unknown;
  evaluation?: EvaluationView;
  mode: Props["mode"];
  onValue: (value: unknown) => void;
}) {
  const state = evaluation?.fields?.[path] ?? evaluation?.fields?.[field.key];
  if (state?.visible === false) return null;
  const disabled = mode === "readonly" || Boolean(field.readOnly) || Boolean(state?.disabled) || Boolean(state?.readOnly);
  const error = errorFor(evaluation, path);
  const options = state?.options ?? field.options ?? [];

  if (field.type === "group") {
    const groupValue = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    return (
      <fieldset className="nested-form">
        <legend>{field.label}</legend>
        {(field.fields ?? []).map((child) => (
          <FieldControl
            key={child.key}
            field={child}
            path={`${path}.${child.key}`}
            value={groupValue[child.key]}
            evaluation={evaluation}
            mode={mode}
            onValue={(next) => onValue({ ...groupValue, [child.key]: next })}
          />
        ))}
      </fieldset>
    );
  }

  if (field.type === "repeat") {
    const items = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
    return (
      <div className="repeat-block">
        <div className="field-label">{field.label}</div>
        {items.map((item, index) => (
          <div className="repeat-item" key={String(item.itemId ?? index)}>
            <div className="repeat-head">
              <strong>
                {field.itemLabel ?? "Item"} {index + 1}
              </strong>
              {mode === "admin" ? (
                <button type="button" className="linkish" onClick={() => onValue(items.filter((_, itemIndex) => itemIndex !== index))}>
                  Remove
                </button>
              ) : null}
            </div>
            {(field.fields ?? []).map((child) => (
              <FieldControl
                key={child.key}
                field={child}
                path={`${path}[${index}].${child.key}`}
                value={item[child.key]}
                evaluation={evaluation}
                mode={mode}
                onValue={(next) => onValue(items.map((current, itemIndex) => (itemIndex === index ? { ...current, [child.key]: next } : current)))}
              />
            ))}
          </div>
        ))}
        {mode !== "readonly" ? (
          <button
            type="button"
            className="secondary"
            onClick={() =>
              onValue([
                ...items,
                Object.fromEntries((field.fields ?? []).map((child) => [child.key, child.type === "group" ? {} : child.type === "table" || child.type === "repeat" ? [] : ""])),
              ])
            }
          >
            Add {field.itemLabel ?? "item"}
          </button>
        ) : null}
        {error ? <div className="field-error">{error}</div> : null}
      </div>
    );
  }

  if (field.type === "table") {
    const rows = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
    return (
      <div className="table-block">
        <div className="field-label">{field.label}</div>
        <table>
          <thead>
            <tr>
              {(field.columns ?? []).map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
              {mode === "admin" ? <th /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {(field.columns ?? []).map((column) => (
                  <td key={column.key}>
                    <input
                      value={String(row[column.key] ?? "")}
                      disabled={disabled}
                      onChange={(event) => onValue(rows.map((current, rowIndex) => (rowIndex === index ? { ...current, [column.key]: event.target.value } : current)))}
                    />
                  </td>
                ))}
                {mode === "admin" ? (
                  <td>
                    <button type="button" className="linkish" onClick={() => onValue(rows.filter((_, rowIndex) => rowIndex !== index))}>
                      Remove
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
        {mode === "admin" ? (
          <button type="button" className="secondary" onClick={() => onValue([...rows, Object.fromEntries((field.columns ?? []).map((column) => [column.key, ""]))])}>
            Add row
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <label className="field">
      <span className="field-label">
        {field.label}
        {field.required || state?.required ? " *" : ""}
      </span>
      {field.type === "textarea" || field.type === "rich_text" || field.type === "description" ? (
        <textarea value={String(value ?? "")} disabled={disabled} onChange={(event) => onValue(event.target.value)} />
      ) : field.type === "select" || field.type === "radio" ? (
        <select value={String(value ?? "")} disabled={disabled} onChange={(event) => onValue(event.target.value)}>
          <option value="">Select a value</option>
          {options
            .filter((option) => !("hidden" in option && option.hidden))
            .map((option) => (
              <option key={option.code} value={option.code} disabled={"disabled" in option ? Boolean(option.disabled) : false}>
                {option.label}
              </option>
            ))}
        </select>
      ) : field.type === "boolean" ? (
        <input type="checkbox" checked={Boolean(value)} disabled={disabled} onChange={(event) => onValue(event.target.checked)} />
      ) : field.type === "multi_select" ? (
        <select
          multiple
          value={Array.isArray(value) ? value.map(String) : []}
          disabled={disabled}
          onChange={(event) => onValue(Array.from(event.target.selectedOptions).map((option) => option.value))}
        >
          {(field.options ?? []).map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.type === "number" || field.type === "integer" || field.type === "decimal" ? "number" : "text"}
          value={value == null ? "" : String(value)}
          disabled={disabled}
          onChange={(event) => onValue(field.type === "number" || field.type === "integer" || field.type === "decimal" ? event.target.value : event.target.value)}
        />
      )}
      {field.helpText ? <span className="help">{field.helpText}</span> : null}
      {error ? <span className="field-error">{error}</span> : null}
    </label>
  );
}

export function DynamicForm({ fields, values, evaluation, mode, onChange }: Props) {
  const visibleFields = fields.filter((field) =>
    mode === "configure" ? Boolean(field.configure ?? field.flags?.configure) : field.type !== "hidden",
  );
  return (
    <div className={mode === "configure" ? "configure-grid" : "form-stack"}>
      {visibleFields.map((field) => (
        <FieldControl
          key={field.key}
          field={field}
          path={field.key}
          value={values[field.key]}
          evaluation={evaluation}
          mode={mode}
          onValue={(next) => onChange({ ...values, [field.key]: next })}
        />
      ))}
    </div>
  );
}

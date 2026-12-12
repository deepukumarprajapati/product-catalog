export type FormField = {
  key: string;
  type: string;
  label: string;
  helpText?: string;
  description?: string;
  required?: boolean;
  readOnly?: boolean;
  configure?: boolean;
  flags?: { configure?: boolean; listable?: boolean; searchable?: boolean; filterable?: boolean; comparable?: boolean; exportable?: boolean };
  visibility?: string;
  options?: Array<{ code: string; label: string }>;
  fields?: FormField[];
  columns?: FormField[];
  itemLabel?: string;
  minItems?: number;
  maxItems?: number;
};

export type EvaluationView = {
  completion?: string;
  values?: Record<string, unknown>;
  calculated?: Record<string, unknown>;
  fields?: Record<string, { visible?: boolean; required?: boolean; disabled?: boolean; readOnly?: boolean; options?: Array<{ code: string; label: string; disabled?: boolean; hidden?: boolean }> }>;
  identifiers?: Record<string, { value?: string; status?: string; parts?: Array<{ key: string; value: string; meaning: string }> }>;
  details?: Array<{ key: string; label: string; rows: Array<{ label: string; value: string; kind?: string; table?: Array<Record<string, string>> }> }>;
  errors?: Array<{ path: string; message: string }>;
};

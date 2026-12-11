# Dynamic form engine

The form engine is the product data system. Catalog administrators define structure. Editors, configurators, APIs, lists, and detail pages all use that structure.

## Schema document

A schema version stores one definition document.

```json
{
  "schemaFormat": 1,
  "familyKey": "nlx-rail-switch",
  "title": "NLX rail switch",
  "sections": [
    {
      "key": "identity",
      "label": "Product description",
      "fields": ["commercial_name", "description", "part_number"]
    }
  ],
  "fields": {},
  "layouts": {
    "admin": "admin_default",
    "configure": "configure_default",
    "detail": "detail_default",
    "list": "list_default"
  },
  "rules": [],
  "formulas": []
}
```

Fields are stored in a map keyed by local key within their container. The engine assigns a stable path when the schema is saved.

## Field path rules

Paths identify every value, including nested and repeated values.

| Path | Meaning |
| --- | --- |
| `description` | Top-level field |
| `interfaces.management` | Field inside a nested form |
| `port_groups[0].quantity` | Field inside the first repeated item |
| `port_groups[0].media_rows[1].distance` | Nested table value inside a repeated item |

API errors, permissions, formulas, and audit diffs use these paths.

Path keys use lowercase letters, digits, and underscores. The engine rejects duplicate keys in the same container.

## Common field properties

Every field definition supports:

| Property | Purpose |
| --- | --- |
| key | Local identifier |
| type | Field type |
| label | Display label |
| helpText | Operator and buyer guidance |
| description | Longer explanatory text shown with the field |
| placeholder | Empty-state hint |
| defaultValue | Initial value |
| required | Completion requirement |
| readOnly | Display without edit, used for calculated values |
| visibility | public, customer, or internal |
| flags | listable, searchable, filterable, comparable, exportable |
| validation | Type-specific rules |
| visibleWhen | Condition that shows the field |
| requiredWhen | Condition that makes the field required |
| unit | Display unit for numeric fields |
| optionSource | Inline options or lookup reference |
| ui | Width, widget hint, and section placement |

## Field types

### Scalar and content fields

| Type | Stored value | Notes |
| --- | --- | --- |
| text | string | Single-line input |
| textarea | string | Multi-line input |
| rich_text | structured document or sanitized HTML | Descriptions and marketing text |
| description | string or rich text | Display block that can also bind to a value |
| number | number | Generic numeric input |
| integer | integer | Whole numbers |
| decimal | decimal string or number with scale | Measured values |
| unit_value | `{ "value": number, "unit": string }` | Value with unit |
| range | `{ "min": number, "max": number, "unit": string }` | Temperature, distance, voltage span |
| boolean | boolean | Checkbox or switch |
| select | string | One option code |
| multi_select | string array | Several option codes |
| radio | string | One option code with radio presentation |
| date | ISO date | Calendar date |
| datetime | ISO datetime | Date and time |
| email | string | Email format |
| url | string | URL format |
| color | string | Color token or hex value |
| currency | `{ "amount": string, "currency": string }` | Money value |
| hidden | any allowed JSON value | System or rule value |
| calculated | depends on result type | Read-only formula result |
| reference | product ID or identifier | Link to another product |
| file | asset ID | Uploaded file |
| image | asset ID | Uploaded image |
| image_gallery | asset ID array | Ordered images |

### Choice options

A select, radio, or multi-select option has:

| Property | Purpose |
| --- | --- |
| code | Stored value and optional identifier segment |
| label | Human meaning |
| description | Optional explanation |
| disabledWhen | Condition that keeps the option visible and unavailable |
| hiddenWhen | Condition that removes the option |
| metadata | Extra values formulas and details can read, such as port count or suffix |

Option codes are stable. Labels can change without changing stored values or identifiers.

### Table field

A table stores an array of row objects.

```json
{
  "key": "cable_lengths",
  "type": "table",
  "label": "Network size - length of cable",
  "minRows": 0,
  "maxRows": 50,
  "columns": [
    { "key": "media", "type": "text", "label": "Media", "required": true },
    { "key": "distance", "type": "text", "label": "Length" },
    { "key": "notes", "type": "textarea", "label": "Notes" }
  ]
}
```

Columns can use scalar types, selects, numbers, and references. The admin editor and, when the schema allows it, the configurator can add and remove rows.

### Nested form

A nested form stores an object.

```json
{
  "key": "interfaces",
  "type": "group",
  "label": "More interfaces",
  "fields": [
    { "key": "power_contact", "type": "text", "label": "Power supply/signaling contact" },
    { "key": "digital_input", "type": "text", "label": "Digital Input" },
    {
      "key": "management",
      "type": "group",
      "label": "Local management",
      "fields": [
        { "key": "connector", "type": "text", "label": "Connector" },
        { "key": "notes", "type": "textarea", "label": "Notes" }
      ]
    }
  ]
}
```

Nested forms can contain any field type, including tables, repeaters, and further nested forms, within the depth limit.

### Repeatable group

A repeatable group stores an array of item objects. The UI shows existing items and an add-more action.

```json
{
  "key": "port_groups",
  "type": "repeat",
  "label": "Port groups",
  "itemLabel": "Port group",
  "minItems": 1,
  "maxItems": 12,
  "fields": [
    { "key": "quantity", "type": "integer", "label": "Quantity", "required": true },
    { "key": "connector", "type": "select", "label": "Connector", "optionSource": "connectors" },
    {
      "key": "media_rows",
      "type": "table",
      "label": "Media details",
      "columns": [
        { "key": "media", "type": "text", "label": "Media" },
        { "key": "distance", "type": "text", "label": "Distance" }
      ]
    },
    {
      "key": "options",
      "type": "group",
      "label": "Group options",
      "fields": [
        { "key": "poe", "type": "boolean", "label": "PoE" },
        {
          "key": "modules",
          "type": "repeat",
          "label": "Modules",
          "maxItems": 8,
          "fields": [
            { "key": "module_code", "type": "text", "label": "Module code" },
            { "key": "module_type", "type": "select", "label": "Module type" }
          ]
        }
      ]
    }
  ]
}
```

A repeated item can contain any form field type. Adding an item creates a value object from field defaults. Removing an item updates paths for later evaluation. Item identity uses a stable `itemId` stored with the item so rules and audit history can follow a row after reorder.

### Section and layout

Sections group fields for entry and display. Layouts decide which fields appear in admin entry, configuration, details, and lists.

A detail layout can include:

- Heading
- Description text
- Label and value row bound to a path
- Calculated row
- Conditional row
- Table bound to a table path or formula result
- Nested group block
- Repeated group block
- Media block
- Document list
- Relation list

## Validation

Validation runs on evaluation and on save.

| Rule | Applies to |
| --- | --- |
| required | Empty values |
| minLength, maxLength | Text |
| pattern | Text |
| min, max, scale | Numbers |
| minItems, maxItems | Repeaters, tables, galleries, multi-select |
| allowed options | Choice fields |
| unique items | Repeaters and tables when configured |
| asset existence and type | File and image fields |
| reference existence | Reference fields |
| custom expression | Any field, using the formula language |

Hidden fields are excluded from required checks unless the schema marks them as required while hidden. Disabled options cannot be submitted.

The result lists errors by path:

```json
{
  "path": "port_groups[1].quantity",
  "code": "required",
  "message": "Quantity is required."
}
```

## Visibility and conditions

Conditions are expressions over current values.

Examples:

- Show fiber distance fields when an uplink media type is fiber.
- Require approval part B when approval part A is a combined certification.
- Show a nested module form when hardware type includes modular ports.

The evaluation result includes field state:

| State | Meaning |
| --- | --- |
| visible | Shown and editable according to mode |
| hidden | Omitted from the current form and from required checks |
| disabled | Visible, not editable, excluded from identifier contribution when the scheme says so |
| readOnly | Visible, not editable |
| required | Must be filled for a complete record |

## Defaults and presets

A field can have a static default. A rule can preset a value when another value changes and the target is empty or always overwritten, according to the rule.

Configurator start can apply family defaults so a buyer begins from a valid base model.

## Value normalization

Before validation, the engine:

- Trims text when configured
- Coerces numeric strings from form posts into numbers
- Drops unknown paths and reports them as errors on write
- Preserves unknown paths from older schema versions only during controlled migration
- Sorts gallery IDs only when the schema does not treat order as meaningful
- Writes repeat item IDs when missing

## Rendering contract

The form renderer receives:

- Schema definition
- Current values
- Evaluation state for each path
- Mode: admin, configure, preview, or readonly
- Locale labels

The renderer emits value changes as path updates. It does not generate identifiers itself. After a change, the client sends values to evaluation and renders the returned state.

Admin mode shows add-more, remove, reorder, and nested editors. Configure mode shows only fields marked as configuration inputs, plus calculated previews the schema places on the configure layout. Readonly mode shows values without edit controls.

## Schema authoring rules

- A draft schema can be edited freely.
- Publishing validates the definition, field paths, option codes, formula dependencies, layout bindings, and identifier references.
- A published schema version stays immutable.
- Editing a published family creates a new draft version.
- Removing a field that already stores values requires a migration plan before the new version can accept existing records.
- Changing a field type requires an explicit conversion rule.

## Permissions inside forms

Field visibility is part of the schema. The access layer removes fields the caller cannot read and rejects writes to fields the caller cannot update.

Internal fields can participate in calculation and identifier generation on the server. Their values stay out of public evaluation responses unless a projected public detail explicitly publishes a derived result that the schema marks public.

## List projection

Listable fields define available columns. A list projection can show:

- Top-level scalar values
- A configured display expression, such as a nested field or a joined summary
- Calculated fields marked listable

The list API returns column metadata and cell values for the requested page. Nested collections appear in lists only through an explicit projection expression, such as item count or a summary formula, so list rows stay bounded.

## Complexity limits

The engine enforces the limits in `docs/04-architecture.md`. Schema publish fails when a definition exceeds them. Payload write fails when values exceed them.

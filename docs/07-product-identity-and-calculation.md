# Product identity and calculation

Product identity is produced from filled data. Calculation keeps details, options, and identifiers consistent with those values.

## Identifier kinds

A family can define several identifiers for the same record.

| Kind | Purpose | Example pattern |
| --- | --- | --- |
| commercial_name | Readable product name whose parts carry meaning | `NLX20-4TX-EEC-HL` |
| order_code | Structured code assembled from option codes | `NLX20-04009999-TTCX99HHSESXX.X.XX` |
| part_number | Article or stock number | `810170034` |
| custom | Tenant-defined identifier, such as distributor code | Defined by the scheme |

The primary identifier is the one shown as the product ID in lists, search, and the product header.

## Generation timing

Generation runs:

1. During configuration evaluation, so the buyer sees the current identifier
2. During admin preview
3. On record save, using server evaluation
4. On publication, storing the published identifier set
5. During import, after values are normalized

The server result is the stored authority.

## Scheme modes

### Segment scheme

A segment scheme builds a code from ordered parts.

Each segment defines:

| Property | Purpose |
| --- | --- |
| key | Segment name |
| source | field path, literal, sequence, formula, or mapped value |
| transform | pad, upper, lower, slice, or map through a lookup |
| prefix and suffix | Literal text around the segment |
| separatorBefore | Text placed before the segment when it is included |
| includeWhen | Condition that includes the segment |
| omitWhenEmpty | Skip the segment and its separator when empty |
| meaningLabel | Human explanation of the segment |
| meaningFrom | label, metadata, or formula result that explains the current value |
| required | Whether the identifier stays partial until this segment has a value |

Example commercial-name scheme for the demo family:

| Segment | Source | Contribution |
| --- | --- | --- |
| family | literal plus datarate mapping | `NLX20` |
| ports | port count and media mapping | `4TX` |
| environment | temperature mapping | `EEC` when extended range is selected |
| approval | approval mapping | `HL` when hazardous-location approval is selected |

The generated explanation stores each included segment, its value, and its meaning. The product page can show that explanation beside the identifier.

### Template scheme

A template scheme formats values with named placeholders and filters.

```text
{family}-{port_summary}{environment_suffix}{approval_suffix}
```

Filters include padding, separators, and lookup replacement. Missing required placeholders keep the identifier partial.

### Expression scheme

An expression scheme uses the formula language to return a string. It is used when the identifier depends on conditions that segments cannot express cleanly. The result still stores the input paths used by the expression.

### Sequence scheme

A sequence scheme allocates the next number in a tenant sequence, with optional prefix, padding, and suffix. Allocation happens on save or publication, according to the scheme, so preview can show a pending part number until the record is stored.

Sequence allocation is transactional and unique within the sequence scope.

### Map scheme

A map scheme looks up a stored identifier from a combination of field values. This supports families where a commercial name is assigned by a table rather than concatenated from every option code.

## Mapping from values to meaningful parts

Industrial names often compress several fields into one readable token. Schemes therefore support lookup maps.

Example:

| Temperature code | Approval code | Environment suffix |
| --- | --- | --- |
| T | X | EEC-HL |
| T | Y | EEC |
| S | X | HL |
| S | Y | empty |

The map is catalog data maintained in admin. Identifier logic stays generic.

## Partial identifiers

When required inputs are missing, evaluation returns:

- `status`: `partial`
- `value`: the assembled prefix or template with empty markers omitted according to the scheme
- `missingPaths`: fields still needed

The product remains incomplete until required segments resolve. A partial identifier is not published as a sellable identity.

## Uniqueness

Each scheme declares a uniqueness scope: family, catalog, or tenant.

On save, the platform normalizes the identifier and rejects a collision with another active product in that scope. Comparison ignores surrounding whitespace. Case sensitivity is a scheme setting, defaulting to case-insensitive comparison with case-preserving display.

Archived products keep their identifiers reserved until a retention policy releases them. This prevents a new product from silently taking a retired public ID.

## Manual override

A scheme can allow editors with `product.identifier.override` to set an identifier manually. The stored source becomes `manual`. Later automatic generation does not replace a manual value until the editor clears the override. Every override is audited.

## Explode

Explode accepts an identifier and reconstructs configuration values.

Segment explode:

1. Match literals and separators
2. Read each segment by fixed width or separator
3. Reverse-map segment text to field values
4. Fill defaults for omitted optional segments
5. Run full evaluation
6. Confirm that generating from the reconstructed values returns the same normalized identifier

If reverse mapping is ambiguous, explode returns the candidate set or an ambiguity error, according to the scheme setting. The default is to reject ambiguity.

Template and expression schemes support explode only when they declare a reverse map. Sequence part numbers resolve by lookup of stored identifiers.

The product header field accepts a known identifier, explodes it, and refreshes the form when explode succeeds. A failed explode leaves current values unchanged and returns a field error.

## Identifier stability

Published identifiers change only when a new revision is published with different identity inputs or an approved override. Share links store the identifier snapshot and the values that produced it.

Changing a published scheme creates a new scheme version. Existing published identifiers keep the scheme version that produced them until the product is republished.

## Calculation model

Calculation turns filled values into derived product data.

Inputs:

- Field values
- Option metadata
- Lookup tables
- Family constants
- Related product attributes when a formula reads an allowed reference

Outputs:

- Calculated field values
- Option states
- Field states
- Identifier results
- Detail projection inputs
- Warnings

## Formula language

Formulas are expressions, stored as text and parsed into a syntax tree. Evaluation uses a whitelist of operators and functions.

Allowed operations:

- Arithmetic: `+`, `-`, `*`, `/`, `%`
- Comparison and boolean logic
- Parentheses
- Field access by path
- Option metadata access
- Conditionals
- String concatenation and formatting
- Collection functions over repeaters and tables: count, sum, min, max, join, any, all
- Lookup by table name and key
- Rounding and unit conversion from tenant conversion tables
- Coalesce and defaulting

The language does not execute application code, access the filesystem, or call the network.

Example formulas:

```text
port_count = sum(port_groups[].quantity) + uplink_port_count
power_w = lookup("power_by_ports", string(port_count)) + if(hardware_type == "P", poe_budget, 0)
heat_btu = round(power_w * 3.412, 0)
port_summary = join(port_groups[], "{quantity} x {speed} {connector}", "; ")
```

## Dependency order

Each formula declares or infers the paths it reads. The engine builds a dependency graph.

- Independent formulas can run in any stable order.
- A formula runs after the values it reads are available.
- A cycle blocks schema publication and returns the cycle path.
- A formula that reads a calculated field runs after that field.

Calculated fields can feed later formulas, constraints, identifiers, and detail rows.

## Constraints

A constraint rule has:

| Property | Purpose |
| --- | --- |
| key | Stable rule key |
| when | Condition |
| target | Field path or option set |
| effect | show, hide, enable, disable, require, preset, setOptions, or error |
| message | Explanation shown to the user |
| priority | Order when several rules touch the same target |

Effects from the reference configurator map to these rules:

- Earlier choices disable incompatible later options.
- Some choices preset later values.
- Some combinations produce a configuration error.
- Reset clears a field so dependent rules run again.

When several rules affect one option, disable wins over enable, and hide wins over show. An error effect marks the configuration invalid and includes the rule message.

## Live recalculation

On each relevant value change:

1. Normalize values
2. Apply presets that the change triggers
3. Evaluate visibility and constraints
4. Clear or keep values that became hidden, according to the field setting
5. Run formulas in dependency order
6. Generate identifiers
7. Build the detail projection
8. Return field states, identifiers, details, warnings, and errors

The configurator shows the returned state. The product ID field updates when the commercial name changes. The details view updates calculated rows such as port summary, cable length, power, temperature, dimensions, and approvals.

## Lookup tables

Lookup tables are tenant data.

| Field | Purpose |
| --- | --- |
| key | Table name used by formulas and maps |
| columns | Key columns and value columns |
| rows | Lookup data |
| version | Table version used during evaluation |

Published evaluation uses the lookup version bound to the published family revision, so later table edits do not change published details until republication.

## Detail calculation

Detail layouts bind rows to paths and formulas.

A fiber configuration can add cable-length rows that a copper-only configuration omits. Power consumption, heat output, weight, dimensions, operating temperature, and approval lists are typical calculated or mapped details.

Conditional rows evaluate after formulas so they can depend on calculated values.

## Configuration completeness

| State | Meaning |
| --- | --- |
| incomplete | Required values or identifier segments are missing |
| invalid | Validation or constraint errors exist |
| complete | Values are valid, identifiers are resolved, and details can be published |
| matched | Complete configuration matches an existing resolved variant or fixed product |

A matched configuration can link to the stored part number and published details of that product.

## Evaluation response shape

```json
{
  "completion": "complete",
  "values": {},
  "calculated": {},
  "fields": {
    "hardware_type": {
      "visible": true,
      "required": true,
      "options": [
        { "code": "0", "label": "Standard", "disabled": false },
        { "code": "2", "label": "Standard + PoE", "disabled": true }
      ]
    }
  },
  "identifiers": {
    "commercial_name": {
      "status": "resolved",
      "value": "NLX20-4TX-EEC-HL",
      "parts": [
        { "key": "family", "value": "NLX20", "meaning": "Rail switch, Fast Ethernet class" },
        { "key": "ports", "value": "4TX", "meaning": "Four copper ports" },
        { "key": "environment", "value": "EEC", "meaning": "Extended environmental conditions" },
        { "key": "approval", "value": "HL", "meaning": "Hazardous-location approval" }
      ]
    }
  },
  "details": {},
  "errors": [],
  "warnings": []
}
```

Public responses include only public fields and public detail rows. The server may still use internal fields while calculating those public results.

## Failure behavior

- Formula errors become field errors on the calculated path and mark the record invalid.
- Missing lookup keys return a configured fallback or a field error. The default is a field error.
- Division by zero returns a field error.
- Identifier collisions block save and publication.
- Explode failures do not partially apply values.

## Testing focus

Later implementation tests cover:

- Commercial name generation from demo values
- Order code segment assembly
- Partial identifiers
- Explode round trip
- Disabled options after a parent choice
- Calculated port summary, power, and conditional detail rows
- Nested and repeated values used by formulas
- Collision rejection
- Public evaluation hiding internal inputs

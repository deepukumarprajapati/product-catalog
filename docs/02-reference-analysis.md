# Reference analysis

Reference: [Belden Global Catalog configurator for BRS20-4TX-EEC-HL](https://catalog.belden.com/index.cfm?event=config&p=BRS20-4TX-EEC-HL&c=Config215832)

This analysis records product behavior to reproduce in original form. It is not a license to copy branding, copy, images, or proprietary datasets.

## Observed catalog structure

The catalog is a hierarchy of product groups. Each node shows a name and a count of items beneath it.

Top-level examples from the reference:

- Wire & Cable
- Connectors & Outlets
- Assemblies & Cordsets
- Patch Panels & Components
- Industrial Networking
- Enterprise Ethernet
- Racks & Cabinets
- Termination Tools & Accessories
- I/O Systems

A selected branch expands into children. Example path:

`Industrial Networking > DIN Rail & Compact Switches > Managed Switches > BOBCAT`

Counts update with the branch. Sibling families such as BEETLE, BXP, BXS, GECKO, and LEMUR sit beside the selected family.

The page also supports global search, region selection, and breadcrumbs back through the hierarchy.

## Product page structure

The inspected page is a configurator product page.

Header content:

- Configurator title: BOBCAT configurator - Next Generation Compact Managed Switch
- Current product identifier in an editable product field: `BRS20-4TX-EEC-HL`
- Previous and next navigation
- Favorite marker
- Product image
- Marketing description
- Link to a replacement configurator
- Primary action: Request Quote
- Secondary actions: Compare, Data Sheet, Add To, Share, Reset All

Tabs:

- CONFIGURE
- DETAILS
- DOWNLOADS
- ACCESSORIES

## Identifier meaning

The visible product identifier is a commercial name. Its parts describe the configured product.

For `BRS20-4TX-EEC-HL`:

| Part | Meaning in the reference family |
| --- | --- |
| BRS20 | BOBCAT rail switch, Fast Ethernet class |
| 4TX | Four copper twisted-pair ports |
| EEC | Extended environmental conditions |
| HL | Hazardous-location approval |

The details tab also shows a structured product code:

`BRS20-04009999-TTCX99HHSESXX.X.XX`

That code is assembled from configuration selections. Observed mapping for this page:

| Segment | Selected meaning |
| --- | --- |
| BRS | BOBCAT Rail Switch |
| 2 | 10/100 Mbit/s ports |
| 0 | Standard hardware type |
| 04 | Four 10/100 Mbit/s Ethernet ports |
| 00 | Zero 1000/2500 Mbit/s ports |
| 99 | Uplink ports identical to other ports / not configurable |
| 99 | Second uplink group identical to other ports / not configurable |
| T | Temperature range -40°C to +70°C |
| T | Voltage range 2 x (12 - 24 VDC) |
| C | Housing IP30 |
| X | Approvals including cUL61010 and ISA12.12.01 |
| 9 | No additional approval |
| 9 | Reserved software packages |
| HH | Hirschmann customization |
| S | Standard technology |
| E | Entry software configuration |
| S | HiOS Layer 2 Standard |
| XX.X. | Latest software version |
| XX | Latest bugfix version |

The details tab also shows a numeric part number, `942170034`, which is a separate identifier for the resolved product.

Other published examples confirm that the commercial name and the order code both change with configuration:

| Commercial name | Product code | Distinguishing result |
| --- | --- | --- |
| BRS20-4TX-EEC-HL | BRS20-04009999-TTCX99HHSESXX.X.XX | 4 copper ports, extended temperature, hazardous location |
| BRS20-4TX/2FX-EEC | BRS20-0600M2M2-TTCY99HHSESXX.X.XX | 4 copper ports plus 2 multimode fiber uplinks |
| BRS20-8TX/2FX-SM-HL | BRS20-1000S2S2-STCX99HHSESXX.X.XX | 8 copper ports plus 2 single-mode fiber uplinks |
| BRS20-12TX | BRS20-12009999-STCY99HHSESXX.X.XX | 12 copper ports |

The commercial name is a readable alias. The order code is the positional encoding of the filled options. A market product needs both, plus a part number or internal key.

## Configure tab

The configure tab is a dependent option form. Each field is a labeled select. The option value is the code that contributes to the product code. The option label is the human meaning.

Observed fields for this configuration:

| Field | Current value |
| --- | --- |
| Product | BRS - BOBCAT Rail Switch |
| Datarate | 2 - 10/100 Mbit/s Ports |
| Hardware Type | 0 - Standard |
| Number of 10/100 Mbit/s Ports | 04 - 4 * 10/100 Mbit/s Ethernet Ports |
| Number of 1000 (2500) Mbit/s Ports | 00 - 0 * 100/1000 Mbit/s Ethernet Ports |
| 1. + 2. Uplink Port | 99 - Identical to other ports / Not configurable |
| 3. + 4. Uplink Port | 99 - Identical to other ports / Not configurable |
| Temperature range | T - -40°C ... +70°C |
| Voltage range | T - 2 x (12 - 24 VDC) |
| Housing | C - IP30 |
| Approvals/Declarations Part A | X - "Z" + cUL61010 + ISA12.12.01 |
| Approvals/Declarations Part B | 9 - no additional approval |
| Software Packages | 9 - Reserved |
| Customization | HH - Hirschmann |
| Technology | S - Standard |
| Software Configuration | E - Entry |
| Software Level | S - HiOS Layer 2 Standard |
| Software version | XX.X. - Latest Software version |
| Bugfix version | XX - Latest Bugfix version |

Each select has a reset control. Options that conflict with earlier choices remain listed and become disabled. Example: PoE hardware types and higher datarates are disabled for the current BRS20 selection.

This is the calculation behavior the new product must generalize:

- A choice can enable, disable, preset, or hide later choices.
- The product identifier updates from the filled values.
- Detail values are derived from the completed configuration.
- Reset restores a field or the whole configuration.
- A known identifier can be entered and expanded back into field values.

Related configurator behavior from the public Hirschmann configuration tool description:

- Mandatory fields must be complete before a configuration is accepted.
- Starting from the first parameter can preset later parameters.
- An entered order code can be exploded into parameter values.
- A configuration check reports errors.
- Changing a parameter marks the displayed code as needing a new check.
- A valid configuration can resolve to a fixed product number when one exists.
- Some product images appear only after enough parameters are selected.

## Details tab

Details are grouped sections of label and value rows. Values depend on the configuration.

Observed groups for the reference product:

- Product description: type, description, part number, port type and quantity
- More interfaces: power supply/signaling contact, digital input, local management
- Network size - length of cable: media-dependent distance
- Network size - cascadibility
- Power requirements: operating voltage, consumption, heat output
- Software groups: switching, redundancy, management, diagnostics, configuration, security
- Time synchronisation
- Industrial profiles
- Miscellaneous
- Ambient conditions: temperature, humidity, MTBF
- Mechanical construction: dimensions, weight, housing, mount type, protection rating
- Mechanical stability
- EMC immunity and emission
- Approvals
- Reliability and guarantee
- Scope of delivery and accessories
- Further instructions and documentation links

Calculated differences across configurations include port summary, cable length rows, power consumption, heat output, operating temperature, dimensions, weight, and MTBF.

A detail layout therefore needs static family text, option-derived text, formulas, conditional rows, and tables.

## Downloads and accessories

Downloads hold documents with title, description, version, and file or link.

Accessories hold related products that belong with the configured item. Accessory availability can depend on the configuration. The reference page can also state that no documents or accessories are available.

## Data shapes the platform must support

The reference uses selects heavily. The requested product must support a wider schema so any industry catalog can be modeled:

- Text input
- Long description and rich text
- Number, unit, range, and currency
- Boolean and choice fields
- Date and time
- Media and files
- Description blocks
- Tables with typed columns
- Nested forms
- Repeatable groups created with an add-more action
- Nested forms inside repeated items
- Calculated and read-only fields
- References to other products

## Behaviors to carry into the architecture

| Reference behavior | Platform capability |
| --- | --- |
| Category tree with counts | Catalog navigation and published counts |
| Commercial ID with meaningful parts | Identifier scheme with named segments and aliases |
| Order code from option codes | Positional identifier generation |
| Part number | Sequence or mapped identifier |
| Dependent selects | Constraint and condition engine |
| Details that change with options | Calculation and detail projection |
| Configure, Details, Downloads, Accessories | Product page tabs driven by record data |
| Datasheet | Generated document from the detail projection |
| Compare, share, reset, quote request | Catalog actions, with quote request as a later or thin first version |
| Search and region | Discovery and optional assortment scope |

## Original demo requirement

Implementation should prove these behaviors with the original Northline Switch family described in `docs/19-demo-scenario.md`.

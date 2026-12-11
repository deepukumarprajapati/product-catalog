# Demo scenario

The demo catalog proves the platform with original data. It follows the same product pattern as the reference configurator: meaningful identifiers, dependent options, calculated details, documents, and accessories.

## Demo tenant

| Item | Value |
| --- | --- |
| Tenant | Northline Industrial |
| Catalog | Northline Product Catalog |
| Visibility | Public |
| Family | NLX Rail Switch |

## Category tree

```text
Industrial Networking
  DIN Rail Switches
    Managed Switches
      NLX
  Accessories
Cables & Connectivity
  Industrial Ethernet Cable
```

## Demo product

Opening configuration represents a managed DIN rail switch.

| Identifier kind | Example value |
| --- | --- |
| Commercial name | NLX20-4TX-EEC-HL |
| Order code | NLX20-04009999-TTCX99NLSESXX.X.XX |
| Part number | 810170034 |

### Commercial name meaning

| Part | Meaning |
| --- | --- |
| NLX20 | NLX rail switch, Fast Ethernet class |
| 4TX | Four copper twisted-pair ports |
| EEC | Extended environmental conditions |
| HL | Hazardous-location approval |

### Order code segments

| Segment | Source field | Example code | Meaning |
| --- | --- | --- | --- |
| Family | product | NLX | NLX Rail Switch |
| Datarate | datarate | 2 | 10/100 Mbit/s ports |
| Hardware type | hardware_type | 0 | Standard |
| Fast Ethernet ports | fe_ports | 04 | Four 10/100 ports |
| Gigabit ports | ge_ports | 00 | Zero gigabit ports |
| Uplink A | uplink_a | 99 | Not separately configured |
| Uplink B | uplink_b | 99 | Not separately configured |
| Temperature | temperature_range | T | -40°C to +70°C |
| Voltage | voltage_range | T | 2 x 12-24 VDC |
| Housing | housing | C | IP30 |
| Approval A | approval_a | X | Includes hazardous-location approval |
| Approval B | approval_b | 9 | No additional approval |
| Software package | software_package | 9 | Reserved |
| Customization | customization | NL | Northline standard |
| Technology | technology | S | Standard |
| Software configuration | software_configuration | E | Entry |
| Software level | software_level | S | Layer 2 Standard |
| Software version | software_version | XX.X. | Latest |
| Bugfix version | bugfix_version | XX | Latest |

## Configure fields

The family schema includes these configuration selects, plus supporting data fields used by details.

| Field | Type | Role |
| --- | --- | --- |
| product | select | Family code |
| datarate | select | Port speed class |
| hardware_type | select | Standard or PoE, with PoE disabled for this base selection |
| fe_ports | select | Copper port count code |
| ge_ports | select | Gigabit port count code |
| uplink_a | select | First uplink pair |
| uplink_b | select | Second uplink pair |
| temperature_range | select | Standard or extended temperature |
| voltage_range | select | Input voltage |
| housing | select | Protection and material |
| approval_a | select | Primary approvals |
| approval_b | select | Additional approvals |
| software_package | select | Software package |
| customization | select | Branding or customer variant |
| technology | select | Technology option |
| software_configuration | select | Software configuration |
| software_level | select | Software feature level |
| software_version | select | Software version |
| bugfix_version | select | Bugfix version |

Dependent behavior:

- Hardware type `2` Standard + PoE stays disabled while the base NLX20 standard selection is active.
- Higher datarate options stay disabled for the NLX20 family entry.
- Fiber cable rows appear when an uplink code selects fiber media.
- Selecting extended temperature adds the `EEC` commercial suffix.
- Selecting hazardous-location approval adds the `HL` commercial suffix.

## Supporting data shapes

The same family schema also stores richer product details.

| Path | Type | Purpose |
| --- | --- | --- |
| description | rich_text | Marketing and technical description |
| interfaces | group | Nested form for power contact, digital input, and management |
| interfaces.management | group | Nested form inside the interfaces group |
| port_groups | repeat | Add-more port groups |
| port_groups[].media_rows | table | Cable or media rows for that group |
| port_groups[].options | group | Nested form inside a repeated item |
| port_groups[].options.modules | repeat | Nested add-more modules inside a repeated item |
| approvals | multi_select | Approval list shown in details |
| documents | file references | Download entries |
| notes | textarea | Internal notes, visibility internal |

This exercises nested forms, tables, repeatable groups, and nested forms inside repeated items.

## Calculated details

| Detail | Source |
| --- | --- |
| Port type and quantity | Summary of port counts, speeds, connectors, and uplinks |
| Operating temperature | Mapped from temperature range |
| Operating voltage | Mapped from voltage range |
| Power consumption | Lookup by port count and hardware type |
| Heat output | Calculated from power consumption |
| Cable length rows | Mapped from selected media |
| Dimensions and weight | Lookup by port count, uplink type, and housing |
| Approval list | Mapped from approval fields |
| IP rating | Mapped from housing |

Example expected details for the opening configuration:

| Label | Value |
| --- | --- |
| Type | NLX20-4TX-EEC-HL |
| Description | Managed industrial switch for DIN rail, fanless design, Fast Ethernet |
| Part number | 810170034 |
| Port type and quantity | 4 ports in total: 4x 10/100BASE-TX / RJ45 |
| Power supply/signaling contact | 1 x plug-in terminal block, 6-pin |
| Digital input | 1 x plug-in terminal block, 2-pin |
| Local management | USB-C |
| Twisted pair length | 0 - 100 m |
| Operating voltage | 2 x 12 VDC ... 24 VDC |
| Operating temperature | -40°C to +70°C |
| Housing | IP30 |
| Mount type | DIN rail |

## Alternate configurations

| Commercial name | Distinguishing choices | Expected detail change |
| --- | --- | --- |
| NLX20-4TX | Standard temperature, no hazardous-location approval | Operating temperature 0°C to +60°C |
| NLX20-4TX-EEC | Extended temperature, no hazardous-location approval | Operating temperature -40°C to +70°C |
| NLX20-4TX/2FX-EEC | Two multimode fiber uplinks | Port summary includes fiber ports and multimode cable length rows |
| NLX20-8TX/2FX-SM-HL | Eight copper ports and single-mode uplinks | Port count, power, weight, and single-mode cable length change |

## Relations and documents

Accessories for the demo switch:

- Configuration adapter for NLX devices
- 6-pin terminal block pack
- 2-pin terminal block pack

Documents:

- NLX datasheet, generated from the detail projection
- NLX installation guide, uploaded PDF

An accessory relation can depend on temperature range so the extended-temperature adapter appears only for EEC configurations.

## Users for demonstration

| Account | Role |
| --- | --- |
| owner@northline.example | Tenant owner |
| admin@northline.example | Catalog administrator |
| editor@northline.example | Product editor |
| reviewer@northline.example | Reviewer |
| customer@northline.example | Customer user |

Local seed passwords are created only when implementation adds seeding, and they remain local demonstration credentials.

## Acceptance walkthrough

1. Sign in as the catalog administrator and open the NLX family.
2. Confirm the schema contains selects, nested interface groups, repeatable port groups, and media tables.
3. Open the family entry as an editor and confirm identifiers calculate from values.
4. Publish the family and product.
5. Open the public catalog and browse to NLX.
6. Open NLX20-4TX-EEC-HL and inspect Configure, Details, Downloads, and Accessories.
7. Change temperature to the standard range and confirm the commercial name, order code, and operating temperature update.
8. Enter a known commercial name or order code and confirm explode restores the matching values.
9. Create a read token limited to published catalog data and confirm it can read the published product and cannot edit it.
10. Confirm an anonymous visitor cannot read internal notes or draft products.

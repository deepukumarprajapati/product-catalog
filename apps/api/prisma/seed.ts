import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { mkdirSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import { evaluateProduct } from "@atlas/form-engine";
import type { SchemaDefinition } from "@atlas/schema";
import { config } from "dotenv";

config({ path: resolve(process.cwd(), ".env") });

const prisma = new PrismaClient();

function option(code: string, label: string, metadata?: Record<string, unknown>) {
  return { code, label, metadata };
}

const switchSchema: SchemaDefinition = {
  schemaFormat: 1,
  familyKey: "nlx-rail-switch",
  title: "NLX rail switch",
  sections: [
    { key: "configure", label: "Configure", fields: ["product", "datarate", "hardware_type", "fe_ports"] },
    { key: "details", label: "Product description", fields: ["description", "interfaces", "port_groups"] },
  ],
  fields: [
    { key: "name", type: "text", label: "Name", defaultValue: "NLX Rail Switch", flags: { listable: true, searchable: true } },
    { key: "description", type: "rich_text", label: "Description", defaultValue: "Managed industrial switch for DIN rail, fanless design, Fast Ethernet.", flags: { searchable: true, comparable: true } },
    { key: "product", type: "select", label: "Product", configure: true, required: true, defaultValue: "NLX", options: [option("NLX", "NLX - NLX Rail Switch")] },
    {
      key: "datarate",
      type: "select",
      label: "Datarate",
      configure: true,
      required: true,
      defaultValue: "2",
      options: [
        option("2", "2 - 10/100 Mbit/s Ports"),
        option("3", "3 - 10/100 and 10/100/1000 Mbit/s Ports"),
        option("4", "4 - 1000 Mbit/s Ethernet Ports"),
      ],
    },
    {
      key: "hardware_type",
      type: "select",
      label: "Hardware Type",
      configure: true,
      required: true,
      defaultValue: "0",
      options: [option("0", "0 - Standard"), option("2", "2 - Standard + PoE")],
    },
    {
      key: "fe_ports",
      type: "select",
      label: "Number of 10/100 Mbit/s Ports",
      configure: true,
      required: true,
      defaultValue: "04",
      options: [
        option("04", "04 - 4 * 10/100 Mbit/s Ethernet Ports", { count: 4 }),
        option("08", "08 - 8 * 10/100 Mbit/s Ethernet Ports", { count: 8 }),
        option("12", "12 - 12 * 10/100 Mbit/s Ethernet Ports", { count: 12 }),
      ],
    },
    {
      key: "ge_ports",
      type: "select",
      label: "Number of 1000 (2500) Mbit/s Ports",
      configure: true,
      required: true,
      defaultValue: "00",
      options: [option("00", "00 - 0 * 100/1000 Mbit/s Ethernet Ports"), option("04", "04 - 4 * 100/1000 Mbit/s Ethernet Ports")],
    },
    {
      key: "uplink_a",
      type: "select",
      label: "1. + 2. Uplink Port",
      configure: true,
      required: true,
      defaultValue: "99",
      options: [
        option("99", "99 - Identical to other ports / Not configurable"),
        option("M2", "M2 - 1 x Multimode / SC (100 MBit/s)"),
        option("S2", "S2 - 1 x Singlemode / SC (100 MBit/s)"),
        option("OO", "OO - 2 x SFP Slot (100/1000 Mbit/s)"),
      ],
    },
    {
      key: "uplink_b",
      type: "select",
      label: "3. + 4. Uplink Port",
      configure: true,
      required: true,
      defaultValue: "99",
      options: [
        option("99", "99 - Identical to other ports / Not configurable"),
        option("M2", "M2 - 1 x Multimode / SC (100 MBit/s)"),
        option("S2", "S2 - 1 x Singlemode / SC (100 MBit/s)"),
      ],
    },
    {
      key: "temperature_range",
      type: "select",
      label: "Temperature range",
      configure: true,
      required: true,
      defaultValue: "T",
      flags: { filterable: true, listable: true, comparable: true },
      options: [option("S", "S - 0°C ... +60°C"), option("T", "T - -40°C ... +70°C"), option("E", "E - -40°C ... +70°C, conformal coating")],
    },
    {
      key: "voltage_range",
      type: "select",
      label: "Voltage range",
      configure: true,
      required: true,
      defaultValue: "T",
      options: [option("T", "T - 2 x (12 - 24 VDC)"), option("F", "F - 2 x (24 - 48 VDC + 24 VAC)")],
    },
    {
      key: "housing",
      type: "select",
      label: "Housing",
      configure: true,
      required: true,
      defaultValue: "C",
      options: [option("C", "C - IP30"), option("D", "D - IP30 Metal"), option("E", "E - IP40 Metal")],
    },
    {
      key: "approval_a",
      type: "select",
      label: "Approvals/Declarations Part A",
      configure: true,
      required: true,
      defaultValue: "X",
      options: [option("Y", "Y - CE, FCC and cUL61010"), option("X", "X - Y + ISA12.12.01"), option("Z", "Z - CE, FCC")],
    },
    { key: "approval_b", type: "select", label: "Approvals/Declarations Part B", configure: true, required: true, defaultValue: "9", options: [option("9", "9 - no additional approval"), option("X", "X - cUL61010 + ISA12.12.01")] },
    { key: "software_package", type: "select", label: "Software Packages", configure: true, required: true, defaultValue: "9", options: [option("9", "9 - Reserved")] },
    { key: "customization", type: "select", label: "Customization", configure: true, required: true, defaultValue: "NL", options: [option("NL", "NL - Northline")] },
    { key: "technology", type: "select", label: "Technology", configure: true, required: true, defaultValue: "S", options: [option("S", "S - Standard")] },
    { key: "software_configuration", type: "select", label: "Software Configuration", configure: true, required: true, defaultValue: "E", options: [option("E", "E - Entry"), option("P", "P - PROFINET")] },
    { key: "software_level", type: "select", label: "Software Level", configure: true, required: true, defaultValue: "S", options: [option("S", "S - Layer 2 Standard"), option("A", "A - Layer 2 Advanced")] },
    { key: "software_version", type: "select", label: "Software version", configure: true, required: true, defaultValue: "XX.X.", options: [option("XX.X.", "XX.X. - Latest Software version")] },
    { key: "bugfix_version", type: "select", label: "Bugfix version", configure: true, required: true, defaultValue: "XX", options: [option("XX", "XX - Latest Bugfix version")] },
    {
      key: "interfaces",
      type: "group",
      label: "More interfaces",
      defaultValue: {
        power_contact: "1 x plug-in terminal block, 6-pin",
        digital_input: "1 x plug-in terminal block, 2-pin",
        management: { connector: "USB-C", notes: "Local management and device replacement" },
      },
      fields: [
        { key: "power_contact", type: "text", label: "Power supply/signaling contact", defaultValue: "1 x plug-in terminal block, 6-pin" },
        { key: "digital_input", type: "text", label: "Digital Input", defaultValue: "1 x plug-in terminal block, 2-pin" },
        {
          key: "management",
          type: "group",
          label: "Local management",
          fields: [
            { key: "connector", type: "text", label: "Connector", defaultValue: "USB-C" },
            { key: "notes", type: "textarea", label: "Notes", defaultValue: "Local management and device replacement" },
          ],
        },
      ],
    },
    {
      key: "port_groups",
      type: "repeat",
      label: "Port groups",
      itemLabel: "Port group",
      minItems: 1,
      maxItems: 8,
      defaultValue: [
        {
          itemId: "pg1",
          quantity: 4,
          connector: "RJ45",
          media_rows: [{ media: "Twisted pair", distance: "0 - 100 m" }],
          options: { poe: false, modules: [] },
        },
      ],
      fields: [
        { key: "quantity", type: "integer", label: "Quantity", required: true, defaultValue: 4 },
        { key: "connector", type: "select", label: "Connector", defaultValue: "RJ45", options: [option("RJ45", "RJ45"), option("SC", "SC"), option("SFP", "SFP")] },
        {
          key: "media_rows",
          type: "table",
          label: "Media details",
          columns: [
            { key: "media", type: "text", label: "Media", required: true },
            { key: "distance", type: "text", label: "Distance" },
          ],
        },
        {
          key: "options",
          type: "group",
          label: "Group options",
          fields: [
            { key: "poe", type: "boolean", label: "PoE", defaultValue: false },
            {
              key: "modules",
              type: "repeat",
              label: "Modules",
              maxItems: 8,
              fields: [
                { key: "module_code", type: "text", label: "Module code" },
                { key: "module_type", type: "select", label: "Module type", options: [option("fiber", "Fiber"), option("copper", "Copper")] },
              ],
            },
          ],
        },
      ],
    },
    { key: "approvals", type: "multi_select", label: "Approvals", defaultValue: ["CE", "FCC", "ISA12.12.01"], options: [option("CE", "CE"), option("FCC", "FCC"), option("ISA12.12.01", "ISA12.12.01")] },
    { key: "notes", type: "textarea", label: "Internal notes", visibility: "internal", defaultValue: "Factory configuration note for NLX family." },
  ],
  rules: [
    { key: "disable_poe", when: 'hardware_type == "0" || datarate == "2"', target: "hardware_type", effect: "disableOption", optionCode: "2", message: "PoE is unavailable for this base selection." },
    { key: "disable_datarate_3", when: 'product == "NLX"', target: "datarate", effect: "disableOption", optionCode: "3" },
    { key: "disable_datarate_4", when: 'product == "NLX"', target: "datarate", effect: "disableOption", optionCode: "4" },
    { key: "disable_ge", when: 'datarate == "2"', target: "ge_ports", effect: "disableOption", optionCode: "04" },
  ],
  formulas: [
    { key: "port_count", expression: "number(fe_ports) + if(uplink_a == \"99\", 0, 2)" },
    { key: "port_summary", expression: 'concat(string(port_count), " ports in total: ", string(number(fe_ports)), "x 10/100BASE-TX / RJ45", if(uplink_a == "M2", "; 2x 100Mbit/s fiber, multimode SC", if(uplink_a == "S2", "; 2x 100Mbit/s fiber, singlemode SC", if(uplink_a == "OO", "; 2x SFP", ""))))' },
    { key: "operating_temperature", expression: 'if(temperature_range == "S", "0°C to +60°C", "-40°C to +70°C")' },
    { key: "operating_voltage", expression: 'if(voltage_range == "T", "2 x 12 VDC ... 24 VDC", "2 x 24 VDC ... 48 VDC")' },
    { key: "power_w", expression: 'lookup("power_by_ports", string(port_count))' },
    { key: "heat_btu", expression: "round(power_w * 3.412, 0)" },
    { key: "weight", expression: 'lookup("weight_by_ports", string(port_count))' },
    { key: "dimensions", expression: 'if(port_count <= 4, "57 mm x 138 mm x 115 mm", "73 mm x 138 mm x 115 mm")' },
    { key: "cable_length", expression: 'if(uplink_a == "M2", "0 - 100 m twisted pair; multimode fiber 0 - 5000 m", if(uplink_a == "S2", "0 - 100 m twisted pair; singlemode fiber 0 - 32.5 km", "0 - 100 m"))' },
    { key: "approval_list", expression: 'if(approval_a == "X", "CE, FCC, cUL61010, ISA12.12.01", if(approval_a == "Y", "CE, FCC, cUL61010", "CE, FCC"))' },
    { key: "ip_rating", expression: 'if(housing == "E", "IP40", "IP30")' },
    { key: "commercial_key", expression: 'concat("NLX", datarate, hardware_type, "-", string(number(fe_ports)), if(uplink_a == "99", "TX", if(uplink_a == "M2", "TX/2FX", if(uplink_a == "S2", "TX/2FX-SM", "TX/2SFP"))), if(temperature_range == "T" || temperature_range == "E", "-EEC", ""), if(approval_a == "X", "-HL", ""))' },
  ],
  identifierSchemes: [
    {
      kind: "commercial_name",
      mode: "segments",
      primary: true,
      explodeEnabled: false,
      segments: [
        { key: "family", source: "formula", expression: 'concat("NLX", datarate, hardware_type)', meaningLabel: "Rail switch family", required: true },
        { key: "ports", source: "formula", expression: 'concat(string(number(fe_ports)), if(uplink_a == "99", "TX", if(uplink_a == "M2", "TX/2FX", if(uplink_a == "S2", "TX/2FX-SM", "TX/2SFP"))))', separatorBefore: "-", meaningLabel: "Port configuration", required: true },
        { key: "environment", source: "formula", expression: 'if(temperature_range == "T" || temperature_range == "E", "EEC", "")', separatorBefore: "-", omitWhenEmpty: true, meaningLabel: "Extended environmental conditions" },
        { key: "approval", source: "formula", expression: 'if(approval_a == "X", "HL", "")', separatorBefore: "-", omitWhenEmpty: true, meaningLabel: "Hazardous-location approval" },
      ],
    },
    {
      kind: "order_code",
      mode: "segments",
      explodeEnabled: true,
      segments: [
        { key: "family", source: "field", path: "product", width: 3, meaningFrom: "label", required: true },
        { key: "datarate", source: "field", path: "datarate", width: 1, meaningFrom: "label", required: true },
        { key: "hardware_type", source: "field", path: "hardware_type", width: 1, meaningFrom: "label", required: true },
        { key: "fe_ports", source: "field", path: "fe_ports", width: 2, separatorBefore: "-", meaningFrom: "label", required: true },
        { key: "ge_ports", source: "field", path: "ge_ports", width: 2, meaningFrom: "label", required: true },
        { key: "uplink_a", source: "field", path: "uplink_a", width: 2, meaningFrom: "label", required: true },
        { key: "uplink_b", source: "field", path: "uplink_b", width: 2, meaningFrom: "label", required: true },
        { key: "temperature_range", source: "field", path: "temperature_range", width: 1, separatorBefore: "-", meaningFrom: "label", required: true },
        { key: "voltage_range", source: "field", path: "voltage_range", width: 1, meaningFrom: "label", required: true },
        { key: "housing", source: "field", path: "housing", width: 1, meaningFrom: "label", required: true },
        { key: "approval_a", source: "field", path: "approval_a", width: 1, meaningFrom: "label", required: true },
        { key: "approval_b", source: "field", path: "approval_b", width: 1, meaningFrom: "label", required: true },
        { key: "software_package", source: "field", path: "software_package", width: 1, meaningFrom: "label", required: true },
        { key: "customization", source: "field", path: "customization", width: 2, meaningFrom: "label", required: true },
        { key: "technology", source: "field", path: "technology", width: 1, meaningFrom: "label", required: true },
        { key: "software_configuration", source: "field", path: "software_configuration", width: 1, meaningFrom: "label", required: true },
        { key: "software_level", source: "field", path: "software_level", width: 1, meaningFrom: "label", required: true },
        { key: "software_version", source: "field", path: "software_version", width: 5, meaningFrom: "label", required: true },
        { key: "bugfix_version", source: "field", path: "bugfix_version", width: 2, meaningFrom: "label", required: true },
      ],
    },
    {
      kind: "part_number",
      mode: "map",
      mapKeyExpression: "commercial_key",
      map: {
        "NLX20-4TX-EEC-HL": "810170034",
        "NLX20-4TX-EEC": "810170030",
        "NLX20-4TX-HL": "810170020",
        "NLX20-4TX": "810170010",
        "NLX20-4TX/2FX-EEC": "810170013",
        "NLX20-8TX/2FX-SM-HL": "810170028",
        "NLX20-8TX": "810170080",
      },
    },
  ],
  lookups: {
    power_by_ports: {
      key: "power_by_ports",
      rows: [
        { key: "4", value: 5 },
        { key: "6", value: 7 },
        { key: "8", value: 8 },
        { key: "10", value: 8 },
        { key: "12", value: 9 },
      ],
    },
    weight_by_ports: {
      key: "weight_by_ports",
      rows: [
        { key: "4", value: "420 g" },
        { key: "6", value: "420 g" },
        { key: "8", value: "500 g" },
        { key: "10", value: "500 g" },
        { key: "12", value: "600 g" },
      ],
    },
    commercial_ports: {
      key: "commercial_ports",
      rows: [
        { key: "4TX/2FX-SM", fe_ports: "04", ge_ports: "00", uplink_a: "S2", uplink_b: "S2" },
        { key: "8TX/2FX-SM", fe_ports: "08", ge_ports: "00", uplink_a: "S2", uplink_b: "S2" },
        { key: "4TX/2FX", fe_ports: "04", ge_ports: "00", uplink_a: "M2", uplink_b: "M2" },
        { key: "8TX/2FX", fe_ports: "08", ge_ports: "00", uplink_a: "M2", uplink_b: "M2" },
        { key: "4TX/2SFP", fe_ports: "04", ge_ports: "00", uplink_a: "OO", uplink_b: "99" },
        { key: "4TX", fe_ports: "04", ge_ports: "00", uplink_a: "99", uplink_b: "99" },
        { key: "8TX", fe_ports: "08", ge_ports: "00", uplink_a: "99", uplink_b: "99" },
        { key: "12TX", fe_ports: "12", ge_ports: "00", uplink_a: "99", uplink_b: "99" },
      ],
    },
    commercial_suffixes: {
      key: "commercial_suffixes",
      rows: [
        { key: "-EEC-HL", temperature_range: "T", approval_a: "X" },
        { key: "-EEC", temperature_range: "T", approval_a: "Y" },
        { key: "-HL", temperature_range: "S", approval_a: "X" },
        { key: "", temperature_range: "S", approval_a: "Y" },
      ],
    },
  },
  detailLayout: [
    {
      key: "description",
      label: "Product description",
      rows: [
        { label: "Type", formulaKey: "commercial_name" },
        { label: "Order code", formulaKey: "order_code" },
        { label: "Description", path: "description" },
        { label: "Part Number", formulaKey: "part_number" },
        { label: "Port Type and Quantity", formulaKey: "port_summary" },
      ],
    },
    {
      key: "interfaces",
      label: "More interfaces",
      rows: [
        { label: "Power supply/signaling contact", path: "interfaces.power_contact" },
        { label: "Digital Input", path: "interfaces.digital_input" },
        { label: "Local Management and Device Replacement", path: "interfaces.management.connector" },
      ],
    },
    {
      key: "network",
      label: "Network size - length of cable",
      rows: [
        { label: "Cable length", formulaKey: "cable_length" },
        { label: "Media rows", kind: "table", tablePath: "port_groups.0.media_rows", visibleWhen: "count(port_groups) > 0" },
      ],
    },
    {
      key: "power",
      label: "Power requirements",
      rows: [
        { label: "Operating Voltage", formulaKey: "operating_voltage" },
        { label: "Power Consumption", formulaKey: "power_w" },
        { label: "Power output in BTU (IT)/h", formulaKey: "heat_btu" },
      ],
    },
    {
      key: "ambient",
      label: "Ambient conditions",
      rows: [{ label: "Operating temperature", formulaKey: "operating_temperature" }],
    },
    {
      key: "mechanical",
      label: "Mechanical construction",
      rows: [
        { label: "Dimensions (WxHxD)", formulaKey: "dimensions" },
        { label: "Weight", formulaKey: "weight" },
        { label: "Housing", formulaKey: "ip_rating" },
        { label: "Mount Type", value: "DIN Rail" },
      ],
    },
    {
      key: "approvals",
      label: "Approvals",
      rows: [{ label: "Approvals", formulaKey: "approval_list" }],
    },
  ],
  listColumns: ["name", "temperature_range"],
};

const accessorySchema: SchemaDefinition = {
  schemaFormat: 1,
  familyKey: "nlx-accessories",
  title: "NLX accessories",
  sections: [{ key: "main", label: "Details", fields: ["name", "description", "part_number"] }],
  fields: [
    { key: "name", type: "text", label: "Name", required: true, flags: { listable: true, searchable: true } },
    { key: "description", type: "textarea", label: "Description", flags: { searchable: true } },
    { key: "part_number", type: "text", label: "Part number", flags: { listable: true, searchable: true } },
  ],
  rules: [],
  formulas: [],
  identifierSchemes: [
    {
      kind: "commercial_name",
      mode: "template",
      template: "{part_number}",
      primary: true,
    },
  ],
  detailLayout: [
    {
      key: "main",
      label: "Product description",
      rows: [
        { label: "Name", path: "name" },
        { label: "Description", path: "description" },
        { label: "Part Number", path: "part_number" },
      ],
    },
  ],
  listColumns: ["name", "part_number"],
};

async function password(value: string) {
  return hash(value, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

async function main() {
  await prisma.productMediaLink.deleteMany();
  await prisma.documentAsset.deleteMany();
  await prisma.productAttributeIndex.deleteMany();
  await prisma.productIdentifier.deleteMany();
  await prisma.productRelation.deleteMany();
  await prisma.productLabel.deleteMany();
  await prisma.productRevision.deleteMany();
  await prisma.product.deleteMany();
  await prisma.schemaVersion.deleteMany();
  await prisma.productFamily.deleteMany();
  await prisma.classificationLabel.deleteMany();
  await prisma.category.deleteMany();
  await prisma.catalog.deleteMany();
  await prisma.mediaAsset.deleteMany();
  await prisma.session.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.accessToken.deleteMany();
  await prisma.auditEvent.deleteMany();
  await prisma.inquiry.deleteMany();
  await prisma.configurationShare.deleteMany();
  await prisma.jobRecord.deleteMany();
  await prisma.identifierSequence.deleteMany();
  await prisma.customerGroup.deleteMany();
  await prisma.inviteToken.deleteMany();
  await prisma.passwordReset.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();

  const tenant = await prisma.tenant.create({
    data: {
      name: "Northline Industrial",
      slug: "northline",
      branding: { title: "Northline Product Catalog", accent: "#0f6e8c" },
      settings: { reviewRequired: false },
    },
  });

  const users = [
    ["owner@northline.example", "Olivia Owner", ["tenant_owner"]],
    ["admin@northline.example", "Amina Admin", ["catalog_admin"]],
    ["editor@northline.example", "Eli Editor", ["product_editor"]],
    ["reviewer@northline.example", "Riley Reviewer", ["reviewer"]],
    ["customer@northline.example", "Casey Customer", ["customer_user"]],
  ] as const;

  for (const [email, displayName, roles] of users) {
    const user = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email,
        displayName,
        passwordHash: await password("Northline-Demo-12"),
        status: "active",
      },
    });
    await prisma.membership.create({
      data: { tenantId: tenant.id, userId: user.id, roles: [...roles], catalogIds: [] },
    });
  }

  const catalog = await prisma.catalog.create({
    data: {
      tenantId: tenant.id,
      name: "Northline Product Catalog",
      slug: "northline",
      visibility: "public",
      status: "published",
      description: "Industrial networking products and accessories.",
    },
  });

  const industrial = await prisma.category.create({ data: { tenantId: tenant.id, catalogId: catalog.id, name: "Industrial Networking", slug: "industrial-networking", sortOrder: 1 } });
  const din = await prisma.category.create({ data: { tenantId: tenant.id, catalogId: catalog.id, parentId: industrial.id, name: "DIN Rail Switches", slug: "din-rail-switches", sortOrder: 1 } });
  const managed = await prisma.category.create({ data: { tenantId: tenant.id, catalogId: catalog.id, parentId: din.id, name: "Managed Switches", slug: "managed-switches", sortOrder: 1 } });
  const nlx = await prisma.category.create({ data: { tenantId: tenant.id, catalogId: catalog.id, parentId: managed.id, name: "NLX", slug: "nlx", sortOrder: 1 } });
  const accessories = await prisma.category.create({ data: { tenantId: tenant.id, catalogId: catalog.id, parentId: industrial.id, name: "Accessories", slug: "accessories", sortOrder: 2 } });
  const cables = await prisma.category.create({ data: { tenantId: tenant.id, catalogId: catalog.id, name: "Cables & Connectivity", slug: "cables-connectivity", sortOrder: 2 } });
  await prisma.category.create({ data: { tenantId: tenant.id, catalogId: catalog.id, parentId: cables.id, name: "Industrial Ethernet Cable", slug: "industrial-ethernet-cable", sortOrder: 1 } });

  await prisma.classificationLabel.create({ data: { tenantId: tenant.id, catalogId: catalog.id, name: "Managed", slug: "managed" } });

  const family = await prisma.productFamily.create({
    data: { tenantId: tenant.id, catalogId: catalog.id, categoryId: nlx.id, name: "NLX Rail Switch", slug: "nlx-rail-switch", kind: "configurable", status: "published" },
  });
  const schema = await prisma.schemaVersion.create({
    data: { tenantId: tenant.id, familyId: family.id, versionNumber: 1, status: "published", definition: switchSchema as object, publishedAt: new Date() },
  });
  await prisma.productFamily.update({ where: { id: family.id }, data: { activeSchemaVersionId: schema.id } });

  const defaults = evaluateProduct(switchSchema, {}, { audience: "internal" });
  // defaults from empty input still apply field defaults through normalization
  const openingValues = {
    name: "NLX Rail Switch",
    description: "Managed industrial switch for DIN rail, fanless design, Fast Ethernet.",
    product: "NLX",
    datarate: "2",
    hardware_type: "0",
    fe_ports: "04",
    ge_ports: "00",
    uplink_a: "99",
    uplink_b: "99",
    temperature_range: "T",
    voltage_range: "T",
    housing: "C",
    approval_a: "X",
    approval_b: "9",
    software_package: "9",
    customization: "NL",
    technology: "S",
    software_configuration: "E",
    software_level: "S",
    software_version: "XX.X.",
    bugfix_version: "XX",
    interfaces: {
      power_contact: "1 x plug-in terminal block, 6-pin",
      digital_input: "1 x plug-in terminal block, 2-pin",
      management: { connector: "USB-C", notes: "Local management and device replacement" },
    },
    port_groups: [
      {
        itemId: "pg1",
        quantity: 4,
        connector: "RJ45",
        media_rows: [{ media: "Twisted pair", distance: "0 - 100 m" }],
        options: { poe: false, modules: [] },
      },
    ],
    approvals: ["CE", "FCC", "ISA12.12.01"],
    notes: "Factory configuration note for NLX family.",
  };
  const evaluated = evaluateProduct(switchSchema, openingValues, { audience: "internal" });
  if (evaluated.identifiers.commercial_name?.value !== "NLX20-4TX-EEC-HL") {
    throw new Error(`Unexpected commercial name ${evaluated.identifiers.commercial_name?.value}`);
  }
  if (evaluated.identifiers.order_code?.value !== "NLX20-04009999-TTCX99NLSESXX.X.XX") {
    throw new Error(`Unexpected order code ${evaluated.identifiers.order_code?.value}`);
  }

  const product = await prisma.product.create({
    data: {
      tenantId: tenant.id,
      catalogId: catalog.id,
      familyId: family.id,
      categoryId: nlx.id,
      recordKind: "family_entry",
      name: "NLX Rail Switch",
      slug: "nlx-rail-switch",
      status: "published",
      primaryIdentifier: evaluated.identifiers.commercial_name.value,
      searchText: `NLX Rail Switch ${evaluated.identifiers.commercial_name.value} ${evaluated.identifiers.order_code.value}`,
    },
  });
  const revision = await prisma.productRevision.create({
    data: {
      tenantId: tenant.id,
      productId: product.id,
      schemaVersionId: schema.id,
      revisionNumber: 1,
      state: "published",
      values: evaluated.values as object,
      computed: evaluated as object,
      completion: evaluated.completion,
      publishedAt: new Date(),
    },
  });
  await prisma.product.update({ where: { id: product.id }, data: { draftRevisionId: revision.id, publishedRevisionId: revision.id } });
  for (const [kind, result] of Object.entries(evaluated.identifiers)) {
    if (!result.value) continue;
    await prisma.productIdentifier.create({
      data: {
        tenantId: tenant.id,
        productId: product.id,
        revisionId: revision.id,
        kind,
        value: result.value,
        normalizedValue: result.value.toLowerCase(),
        meaning: result.parts as object,
        isPrimary: kind === "commercial_name",
        publication: "published",
      },
    });
  }

  const storageDir = resolve(process.cwd(), process.env.STORAGE_DIR ?? "../../storage");
  const imageId = "11111111-1111-4111-8111-111111111111";
  const imageKey = join("tenants", tenant.id, "assets", imageId, "nlx-switch.svg");
  mkdirSync(join(storageDir, "tenants", tenant.id, "assets", imageId), { recursive: true });
  writeFileSync(
    join(storageDir, imageKey),
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="280" viewBox="0 0 240 280"><rect width="240" height="280" fill="#eef3f7"/><rect x="70" y="24" width="100" height="232" rx="12" fill="#1f6f8b"/><rect x="86" y="44" width="68" height="28" rx="4" fill="#d7eef5"/><rect x="86" y="88" width="68" height="18" rx="3" fill="#0d3d4d"/><rect x="86" y="116" width="68" height="18" rx="3" fill="#0d3d4d"/><rect x="86" y="144" width="68" height="18" rx="3" fill="#0d3d4d"/><rect x="86" y="172" width="68" height="18" rx="3" fill="#0d3d4d"/><circle cx="120" cy="220" r="10" fill="#f2c14e"/></svg>`,
  );
  const image = await prisma.mediaAsset.create({
    data: { id: imageId, tenantId: tenant.id, storageKey: imageKey, filename: "nlx-switch.svg", mimeType: "image/svg+xml", byteSize: 500, altText: "NLX rail switch" },
  });

  const docFileId = "22222222-2222-4222-8222-222222222222";
  const docKey = join("tenants", tenant.id, "assets", docFileId, "nlx-installation-guide.txt");
  mkdirSync(join(storageDir, "tenants", tenant.id, "assets", docFileId), { recursive: true });
  writeFileSync(join(storageDir, docKey), "NLX installation guide\nMount the switch on DIN rail and connect the terminal blocks.\n");
  const docMedia = await prisma.mediaAsset.create({
    data: { id: docFileId, tenantId: tenant.id, storageKey: docKey, filename: "nlx-installation-guide.txt", mimeType: "text/plain", byteSize: 80, altText: "Installation guide" },
  });
  const document = await prisma.documentAsset.create({
    data: { tenantId: tenant.id, mediaId: docMedia.id, title: "NLX installation guide", description: "Mounting and connection instructions.", versionLabel: "1.0" },
  });
  await prisma.productMediaLink.create({ data: { tenantId: tenant.id, productId: product.id, mediaId: image.id, role: "primary", sortOrder: 0 } });
  await prisma.productMediaLink.create({ data: { tenantId: tenant.id, productId: product.id, documentId: document.id, role: "download", sortOrder: 1 } });

  const accessoryFamily = await prisma.productFamily.create({
    data: { tenantId: tenant.id, catalogId: catalog.id, categoryId: accessories.id, name: "NLX Accessories", slug: "nlx-accessories", kind: "fixed", status: "published" },
  });
  const accessoryVersion = await prisma.schemaVersion.create({
    data: { tenantId: tenant.id, familyId: accessoryFamily.id, versionNumber: 1, status: "published", definition: accessorySchema as object, publishedAt: new Date() },
  });
  await prisma.productFamily.update({ where: { id: accessoryFamily.id }, data: { activeSchemaVersionId: accessoryVersion.id } });

  const accessoryItems = [
    { name: "Configuration adapter", slug: "nlx-config-adapter", part: "810239001", description: "Configuration adapter for NLX devices.", condition: 'temperature_range == "T" || temperature_range == "E"' },
    { name: "6-pin terminal block pack", slug: "nlx-terminal-6", part: "810845013", description: "6-pin terminal block with screw lock, 50 pieces.", condition: null },
    { name: "2-pin terminal block pack", slug: "nlx-terminal-2", part: "810845009", description: "2-pin terminal block with screw lock, 50 pieces.", condition: null },
  ];

  for (const [index, item] of accessoryItems.entries()) {
    const values = { name: item.name, description: item.description, part_number: item.part };
    const accessoryEval = evaluateProduct(accessorySchema, values, { audience: "internal" });
    const accessory = await prisma.product.create({
      data: {
        tenantId: tenant.id,
        catalogId: catalog.id,
        familyId: accessoryFamily.id,
        categoryId: accessories.id,
        recordKind: "fixed_product",
        name: item.name,
        slug: item.slug,
        status: "published",
        primaryIdentifier: item.part,
        searchText: `${item.name} ${item.part}`,
      },
    });
    const accessoryRevision = await prisma.productRevision.create({
      data: {
        tenantId: tenant.id,
        productId: accessory.id,
        schemaVersionId: accessoryVersion.id,
        revisionNumber: 1,
        state: "published",
        values: accessoryEval.values as object,
        computed: accessoryEval as object,
        completion: accessoryEval.completion,
        publishedAt: new Date(),
      },
    });
    await prisma.product.update({ where: { id: accessory.id }, data: { draftRevisionId: accessoryRevision.id, publishedRevisionId: accessoryRevision.id } });
    await prisma.productRelation.create({
      data: {
        tenantId: tenant.id,
        fromProductId: product.id,
        toProductId: accessory.id,
        relationType: "accessory",
        condition: item.condition,
        sortOrder: index,
      },
    });
  }

  console.log("Seeded Northline catalog", {
    commercial: evaluated.identifiers.commercial_name.value,
    order: evaluated.identifiers.order_code.value,
    part: evaluated.identifiers.part_number.value,
    completion: evaluated.completion,
    defaultsCompletion: defaults.completion,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { Injectable } from "@nestjs/common";
import { validateSchema, type SchemaDefinition } from "@atlas/schema";
import { detectFormulaCycle } from "@atlas/calc-engine";
import { PrismaService } from "./prisma.service";
import { AuditService } from "./audit.service";
import { catalogAllowed, canReadPublishedAccess, normalizeAccessVisibility, type Principal } from "./auth";
import { conflict, forbidden, invalid, notFound, slugify } from "./common";

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private tenantOf(principal: Principal) {
    if (!principal.tenantId) throw forbidden();
    return principal.tenantId;
  }

  async listCatalogs(principal: Principal) {
    if (principal.type === "anonymous") {
      return this.prisma.catalog.findMany({
        where: { status: "published", visibility: "public" },
        orderBy: { name: "asc" },
        include: { tenant: true },
      });
    }
    const tenantId = this.tenantOf(principal);
    const catalogs = await this.prisma.catalog.findMany({ where: { tenantId }, orderBy: { name: "asc" } });
    return catalogs.filter((catalog) => catalogAllowed(principal, catalog.id));
  }

  async createCatalog(principal: Principal, body: { name: string; slug?: string; visibility?: string; description?: string }) {
    const tenantId = this.tenantOf(principal);
    const slug = slugify(body.slug || body.name);
    const existing = await this.prisma.catalog.findUnique({ where: { tenantId_slug: { tenantId, slug } } });
    if (existing) throw conflict("A catalog with this slug already exists.");
    const catalog = await this.prisma.catalog.create({
      data: {
        tenantId,
        name: body.name,
        slug,
        visibility: normalizeAccessVisibility(body.visibility),
        description: body.description ?? "",
        status: "draft",
      },
    });
    await this.audit.record({ tenantId, actorType: principal.type, actorId: principal.userId, action: "catalog.create", entityType: "catalog", entityId: catalog.id, after: catalog });
    return catalog;
  }

  async getCatalog(principal: Principal, id: string) {
    const catalog = await this.prisma.catalog.findUnique({ where: { id }, include: { tenant: true } });
    if (!catalog) throw notFound();
    if (principal.type === "anonymous" || principal.type === "token") {
      if (catalog.status !== "published") throw notFound();
      if (principal.type === "anonymous" && catalog.visibility !== "public") throw notFound();
    } else if (catalog.tenantId !== principal.tenantId) {
      throw notFound();
    }
    if (!catalogAllowed(principal, catalog.id) && principal.type !== "anonymous") throw notFound();
    return catalog;
  }

  async updateCatalog(principal: Principal, id: string, body: Record<string, unknown>) {
    const catalog = await this.getCatalog(principal, id);
    if (catalog.tenantId !== principal.tenantId) throw notFound();
    const visibility =
      body.visibility === undefined ? undefined : normalizeAccessVisibility(body.visibility, catalog.visibility as "public");
    return this.prisma.catalog.update({
      where: { id },
      data: {
        name: typeof body.name === "string" ? body.name : undefined,
        visibility,
        description: typeof body.description === "string" ? body.description : undefined,
        status: typeof body.status === "string" ? body.status : undefined,
      },
    });
  }

  async publishCatalog(principal: Principal, id: string) {
    const catalog = await this.getCatalog(principal, id);
    return this.prisma.catalog.update({ where: { id: catalog.id }, data: { status: "published" } });
  }

  async resolvePublicCatalog(slug: string, tenantSlug?: string, principal?: Principal) {
    const catalogs = await this.prisma.catalog.findMany({
      where: {
        slug,
        status: "published",
        ...(tenantSlug ? { tenant: { slug: tenantSlug } } : {}),
      },
      include: { tenant: true },
    });
    if (catalogs.length !== 1) throw notFound("Catalog not found.");
    const catalog = catalogs[0];
    const caller = principal ?? ({ type: "anonymous", roles: [], permissions: new Set(), catalogIds: [], audience: "public" } as Principal);
    if (!canReadPublishedAccess(caller, catalog.visibility, "public")) {
      throw notFound("Catalog not found.");
    }
    return catalog;
  }

  async categoryTree(principal: Principal, catalogId: string, staff = false) {
    const catalog = await this.getCatalog(principal, catalogId);
    const categories = await this.prisma.category.findMany({
      where: { catalogId: catalog.id, ...(staff && principal.audience === "internal" ? {} : { status: "published" }) },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    const products = await this.prisma.product.findMany({
      where: {
        catalogId: catalog.id,
        ...(staff && principal.permissions.has("product.read_draft") ? { status: { not: "archived" } } : { status: "published" }),
      },
      select: { id: true, categoryId: true, accessVisibility: true },
    });
    const visibleProducts = products.filter((product) =>
      staff || canReadPublishedAccess(principal, catalog.visibility, product.accessVisibility),
    );
    const childrenOf = (parentId: string | null): string[] => {
      const direct = categories.filter((item) => item.parentId === parentId).map((item) => item.id);
      return direct.flatMap((id) => [id, ...childrenOf(id)]);
    };
    const countFor = (categoryId: string) => {
      const ids = new Set([categoryId, ...childrenOf(categoryId)]);
      return visibleProducts.filter((product) => ids.has(product.categoryId)).length;
    };
    const build = (parentId: string | null): unknown[] =>
      categories
        .filter((item) => item.parentId === parentId)
        .map((item) => ({
          id: item.id,
          name: item.name,
          slug: item.slug,
          parentId: item.parentId,
          status: item.status,
          count: countFor(item.id),
          children: build(item.id),
        }));
    return build(null);
  }

  async createCategory(principal: Principal, catalogId: string, body: { name: string; slug?: string; parentId?: string; description?: string }) {
    const catalog = await this.getCatalog(principal, catalogId);
    const category = await this.prisma.category.create({
      data: {
        tenantId: catalog.tenantId,
        catalogId: catalog.id,
        parentId: body.parentId || null,
        name: body.name,
        slug: slugify(body.slug || body.name),
        description: body.description ?? "",
        status: "published",
      },
    });
    return category;
  }

  async updateCategory(principal: Principal, id: string, body: Record<string, unknown>) {
    const category = await this.prisma.category.findFirst({ where: { id, tenantId: this.tenantOf(principal) } });
    if (!category) throw notFound();
    return this.prisma.category.update({
      where: { id },
      data: {
        name: typeof body.name === "string" ? body.name : undefined,
        parentId: body.parentId === null ? null : typeof body.parentId === "string" ? body.parentId : undefined,
        sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : undefined,
        status: typeof body.status === "string" ? body.status : undefined,
        description: typeof body.description === "string" ? body.description : undefined,
      },
    });
  }

  async archiveCategory(principal: Principal, id: string) {
    const category = await this.prisma.category.findFirst({ where: { id, tenantId: this.tenantOf(principal) } });
    if (!category) throw notFound();
    const products = await this.prisma.product.count({ where: { categoryId: id, status: { not: "archived" } } });
    if (products) throw invalid("Move or archive products before archiving this category.");
    return this.prisma.category.update({ where: { id }, data: { status: "archived" } });
  }

  async listFamilies(principal: Principal, catalogId: string) {
    const catalog = await this.getCatalog(principal, catalogId);
    return this.prisma.productFamily.findMany({
      where: {
        catalogId: catalog.id,
        ...(principal.permissions.has("product.read_draft") ? {} : { status: "published" }),
      },
      orderBy: { name: "asc" },
    });
  }

  async createFamily(principal: Principal, catalogId: string, body: { name: string; categoryId: string; slug?: string; kind?: string }) {
    const catalog = await this.getCatalog(principal, catalogId);
    return this.prisma.productFamily.create({
      data: {
        tenantId: catalog.tenantId,
        catalogId: catalog.id,
        categoryId: body.categoryId,
        name: body.name,
        slug: slugify(body.slug || body.name),
        kind: body.kind ?? "configurable",
        status: "draft",
      },
    });
  }

  async getFamily(principal: Principal, id: string) {
    const family = await this.prisma.productFamily.findUnique({ where: { id }, include: { schemas: { orderBy: { versionNumber: "desc" } } } });
    if (!family) throw notFound();
    if (principal.tenantId && family.tenantId !== principal.tenantId) throw notFound();
    if (!principal.permissions.has("product.read_draft") && family.status !== "published") throw notFound();
    return family;
  }

  async updateFamily(principal: Principal, id: string, body: Record<string, unknown>) {
    const family = await this.getFamily(principal, id);
    return this.prisma.productFamily.update({
      where: { id: family.id },
      data: {
        name: typeof body.name === "string" ? body.name : undefined,
        categoryId: typeof body.categoryId === "string" ? body.categoryId : undefined,
        kind: typeof body.kind === "string" ? body.kind : undefined,
        status: typeof body.status === "string" ? body.status : undefined,
      },
    });
  }

  async createSchema(principal: Principal, familyId: string, definition: SchemaDefinition) {
    const family = await this.getFamily(principal, familyId);
    const latest = await this.prisma.schemaVersion.findFirst({ where: { familyId }, orderBy: { versionNumber: "desc" } });
    return this.prisma.schemaVersion.create({
      data: {
        tenantId: family.tenantId,
        familyId,
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        status: "draft",
        definition: definition as object,
        createdBy: principal.userId,
      },
    });
  }

  async getSchema(principal: Principal, id: string) {
    const schema = await this.prisma.schemaVersion.findUnique({ where: { id } });
    if (!schema) throw notFound();
    if (principal.tenantId && schema.tenantId !== principal.tenantId) throw notFound();
    if (schema.status !== "published" && !principal.permissions.has("schema.read") && !principal.permissions.has("product.read_draft")) throw notFound();
    return schema;
  }

  async saveSchema(principal: Principal, id: string, definition: SchemaDefinition) {
    const schema = await this.getSchema(principal, id);
    if (schema.status !== "draft") throw invalid("Published schema versions cannot be edited in place.");
    const errors = validateSchema(definition);
    if (errors.length) throw invalid("Schema definition is invalid.", errors);
    return this.prisma.schemaVersion.update({ where: { id }, data: { definition: definition as object } });
  }

  async validateSchemaVersion(principal: Principal, id: string) {
    const schema = await this.getSchema(principal, id);
    const definition = schema.definition as unknown as SchemaDefinition;
    const errors = validateSchema(definition);
    const cycle = detectFormulaCycle(definition.formulas ?? []);
    if (cycle) errors.push({ path: "formulas", code: "cycle", message: cycle });
    return { valid: errors.length === 0, errors };
  }

  async publishSchema(principal: Principal, id: string) {
    const schema = await this.getSchema(principal, id);
    const result = await this.validateSchemaVersion(principal, id);
    if (!result.valid) throw invalid("Schema cannot be published.", result.errors);
    const published = await this.prisma.schemaVersion.update({
      where: { id },
      data: { status: "published", publishedAt: new Date() },
    });
    await this.prisma.productFamily.update({
      where: { id: schema.familyId },
      data: { activeSchemaVersionId: published.id, status: "published" },
    });
    await this.audit.record({
      tenantId: schema.tenantId,
      actorType: principal.type,
      actorId: principal.userId,
      action: "schema.publish",
      entityType: "schema",
      entityId: schema.id,
    });
    return published;
  }

  async listLabels(principal: Principal, catalogId: string) {
    await this.getCatalog(principal, catalogId);
    return this.prisma.classificationLabel.findMany({ where: { catalogId }, orderBy: { name: "asc" } });
  }

  async createLabel(principal: Principal, catalogId: string, body: { name: string; slug?: string }) {
    const catalog = await this.getCatalog(principal, catalogId);
    return this.prisma.classificationLabel.create({
      data: { tenantId: catalog.tenantId, catalogId, name: body.name, slug: slugify(body.slug || body.name) },
    });
  }
}

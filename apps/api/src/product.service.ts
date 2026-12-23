import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  comparePlannedToIdentifier,
  evaluateProduct,
  explodeAndEvaluate,
  resetValues,
  defaultValues,
} from "@atlas/form-engine";
import { explodeWithSchemes, normalizeIdentifier } from "@atlas/identity-engine";
import type { SchemaDefinition } from "@atlas/schema";
import type { Audience } from "@atlas/shared";
import { evaluateExpression, isTruthy } from "@atlas/calc-engine";
import { PrismaService } from "./prisma.service";
import { AuditService } from "./audit.service";
import { CatalogService } from "./catalog.service";
import { canReadPublishedAccess, normalizeAccessVisibility, type Principal } from "./auth";
import { conflict, forbidden, invalid, notFound, pageParams, slugify } from "./common";

@Injectable()
export class ProductService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly catalogs: CatalogService,
  ) {}

  private async schemaFor(schemaVersionId: string) {
    const schema = await this.prisma.schemaVersion.findUnique({ where: { id: schemaVersionId } });
    if (!schema) throw notFound("Schema version not found.");
    return { schema, definition: schema.definition as unknown as SchemaDefinition };
  }

  private audienceFor(principal: Principal, requested?: string): Audience {
    if (principal.type === "anonymous") return "public";
    if (principal.type === "token") return principal.audience;
    if (requested === "public" || requested === "customer" || requested === "internal") {
      if (requested === "internal" && !principal.permissions.has("product.read_internal")) return principal.audience;
      return requested;
    }
    return principal.audience;
  }

  async allocateSequences(tenantId: string, definition: SchemaDefinition, current: Record<string, string>) {
    const sequences = { ...current };
    for (const scheme of definition.identifierSchemes ?? []) {
      if (scheme.mode !== "sequence") continue;
      const name = scheme.sequenceName ?? scheme.kind;
      if (sequences[scheme.kind] || sequences[name]) continue;
      const row = await this.prisma.identifierSequence.upsert({
        where: { tenantId_name: { tenantId, name } },
        update: { nextValue: { increment: 1 } },
        create: { tenantId, name, nextValue: 2 },
      });
      const allocated = String(scheme.mode === "sequence" ? row.nextValue - 1 : row.nextValue);
      sequences[scheme.kind] = allocated;
      sequences[name] = allocated;
      for (const segment of scheme.segments ?? []) {
        if (segment.source === "sequence") sequences[segment.key] = allocated;
      }
    }
    return sequences;
  }

  async assertUniqueIdentifiers(
    tenantId: string,
    categoryId: string,
    productId: string,
    identifiers: Record<string, { value: string; status: string }>,
  ) {
    for (const [kind, result] of Object.entries(identifiers)) {
      if (!result.value || result.status !== "resolved") continue;
      const existing = await this.prisma.productIdentifier.findFirst({
        where: {
          tenantId,
          kind,
          normalizedValue: normalizeIdentifier(result.value),
          productId: { not: productId },
          product: { categoryId, status: { not: "archived" } },
        },
      });
      if (existing) throw conflict(`Identifier ${result.value} is already used in this category.`);
    }
  }

  async writeIdentifiers(tenantId: string, productId: string, revisionId: string, identifiers: Record<string, { kind?: string; value: string; parts: unknown; status: string }>, publication: string) {
    await this.prisma.productIdentifier.deleteMany({ where: { revisionId } });
    const rows = Object.entries(identifiers)
      .filter(([, result]) => result.value)
      .map(([kind, result], index) => ({
        tenantId,
        productId,
        revisionId,
        kind,
        value: result.value,
        normalizedValue: normalizeIdentifier(result.value),
        meaning: result.parts as Prisma.InputJsonValue,
        source: "generated",
        isPrimary: kind === "commercial_name" || index === 0,
        publication,
      }));
    if (rows.length) await this.prisma.productIdentifier.createMany({ data: rows });
  }

  async indexAttributes(tenantId: string, productId: string, revisionId: string, publication: string, definition: SchemaDefinition, values: Record<string, unknown>) {
    await this.prisma.productAttributeIndex.deleteMany({ where: { revisionId } });
    const rows = definition.fields
      .filter((field) => field.flags?.filterable || field.flags?.listable || field.flags?.searchable)
      .map((field) => {
        const value = values[field.key];
        return {
          tenantId,
          productId,
          revisionId,
          publication,
          path: field.key,
          valueText: value == null ? null : String(value),
          valueNumber: typeof value === "number" ? value : null,
          valueBool: typeof value === "boolean" ? value : null,
        };
      });
    if (rows.length) await this.prisma.productAttributeIndex.createMany({ data: rows });
  }

  searchText(productName: string, identifiers: Record<string, { value: string }>, values: Record<string, unknown>, definition: SchemaDefinition) {
    const parts = [productName, ...Object.values(identifiers).map((item) => item.value)];
    for (const field of definition.fields) {
      if (field.flags?.searchable && values[field.key] != null) parts.push(String(values[field.key]));
    }
    return parts.join(" ");
  }

  async listProducts(principal: Principal, catalogId: string, query: Record<string, unknown>) {
    const catalog = await this.catalogs.getCatalog(principal, catalogId);
    const { page, pageSize, skip } = pageParams(query);
    const staff = principal.permissions.has("product.read_draft");
    const where: Prisma.ProductWhereInput = {
      catalogId: catalog.id,
      tenantId: catalog.tenantId,
      ...(staff && query.status ? { status: String(query.status) } : staff && query.includeDrafts === "true" ? { status: { not: "archived" } } : { status: "published" }),
      ...(query.categoryId ? { categoryId: String(query.categoryId) } : {}),
      ...(query.familyId ? { familyId: String(query.familyId) } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: String(query.q), mode: "insensitive" } },
              { primaryIdentifier: { contains: String(query.q), mode: "insensitive" } },
              { searchText: { contains: String(query.q), mode: "insensitive" } },
              { slug: { contains: String(query.q), mode: "insensitive" } },
            ],
          }
        : {}),
    };
    if (!staff) {
      if (principal.type === "anonymous") {
        where.accessVisibility = "public";
      } else if (!principal.permissions.has("catalog.read_customer") && !principal.permissions.has("product.update")) {
        where.accessVisibility = { in: ["public", "authenticated"] };
      }
    }
    if (query.categorySlug) {
      const category = await this.prisma.category.findFirst({ where: { catalogId, slug: String(query.categorySlug) } });
      if (category) {
        const all = await this.prisma.category.findMany({ where: { catalogId } });
        const ids = new Set<string>([category.id]);
        const addChildren = (parentId: string) => {
          for (const child of all.filter((item) => item.parentId === parentId)) {
            ids.add(child.id);
            addChildren(child.id);
          }
        };
        addChildren(category.id);
        where.categoryId = { in: [...ids] };
      }
    }
    const [total, items] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { name: "asc" },
        include: { family: true },
      }),
    ]);
    const visible = items.filter((item) => staff || canReadPublishedAccess(principal, catalog.visibility, item.accessVisibility));
    return {
      page,
      pageSize,
      total: staff ? total : visible.length,
      items: visible.map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
        status: item.status,
        recordKind: item.recordKind,
        accessVisibility: item.accessVisibility,
        primaryIdentifier: item.primaryIdentifier,
        familyId: item.familyId,
        familyName: item.family.name,
        categoryId: item.categoryId,
        updatedAt: item.updatedAt,
      })),
    };
  }

  async createProduct(principal: Principal, familyId: string, body: { name: string; slug?: string; recordKind?: string; categoryId?: string; values?: Record<string, unknown> }) {
    if (!principal.tenantId) throw forbidden();
    const family = await this.prisma.productFamily.findFirst({ where: { id: familyId, tenantId: principal.tenantId } });
    if (!family) throw notFound();
    const schemaId = family.activeSchemaVersionId ?? (await this.prisma.schemaVersion.findFirst({ where: { familyId, status: "draft" }, orderBy: { versionNumber: "desc" } }))?.id;
    if (!schemaId) throw invalid("Publish or create a schema before adding products.");
    const { definition } = await this.schemaFor(schemaId);
    const values = body.values ?? defaultValues(definition);
    const product = await this.prisma.product.create({
      data: {
        tenantId: family.tenantId,
        catalogId: family.catalogId,
        familyId: family.id,
        categoryId: body.categoryId ?? family.categoryId,
        recordKind: body.recordKind ?? (family.kind === "configurable" ? "family_entry" : "fixed_product"),
        name: body.name,
        slug: slugify(body.slug || body.name),
        status: "draft",
      },
    });
    const sequences = await this.allocateSequences(family.tenantId, definition, {});
    const evaluated = evaluateProduct(definition, values, { audience: "internal", sequences });
    await this.assertUniqueIdentifiers(family.tenantId, product.categoryId, product.id, evaluated.identifiers);
    const revision = await this.prisma.productRevision.create({
      data: {
        tenantId: family.tenantId,
        productId: product.id,
        schemaVersionId: schemaId,
        revisionNumber: 1,
        state: "draft",
        values: evaluated.values as Prisma.InputJsonValue,
        computed: evaluated as unknown as Prisma.InputJsonValue,
        completion: evaluated.completion,
        createdBy: principal.userId,
      },
    });
    await this.writeIdentifiers(family.tenantId, product.id, revision.id, evaluated.identifiers, "draft");
    await this.indexAttributes(family.tenantId, product.id, revision.id, "draft", definition, evaluated.values);
    return this.prisma.product.update({
      where: { id: product.id },
      data: {
        draftRevisionId: revision.id,
        primaryIdentifier: evaluated.identifiers.commercial_name?.value || evaluated.identifiers.order_code?.value || null,
        searchText: this.searchText(product.name, evaluated.identifiers, evaluated.values, definition),
      },
    });
  }

  async getProduct(principal: Principal, id: string, preferDraft = false) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        family: true,
        catalog: { include: { tenant: true } },
        mediaLinks: { include: { media: true, document: { include: { media: true } } }, orderBy: { sortOrder: "asc" } },
        relationsFrom: { include: { toProduct: true }, orderBy: { sortOrder: "asc" } },
        labels: { include: { label: true } },
      },
    });
    if (!product) throw notFound();
    const staff = principal.permissions.has("product.read_draft") && principal.tenantId === product.tenantId;
    if (!staff && product.status !== "published") throw notFound();
    if (principal.tenantId && principal.tenantId !== product.tenantId && principal.type !== "anonymous") throw notFound();
    if (!staff && !canReadPublishedAccess(principal, product.catalog.visibility, product.accessVisibility)) throw notFound();
    const revisionId = preferDraft && staff ? product.draftRevisionId : product.publishedRevisionId ?? (staff ? product.draftRevisionId : null);
    if (!revisionId) throw notFound();
    const revision = await this.prisma.productRevision.findUnique({ where: { id: revisionId } });
    if (!revision) throw notFound();
    const { definition } = await this.schemaFor(revision.schemaVersionId);
    const audience = this.audienceFor(principal);
    const evaluated = evaluateProduct(definition, revision.values as Record<string, unknown>, { audience });
    return this.presentProduct(product, revision, definition, evaluated, audience, staff);
  }

  presentProduct(
    product: {
      id: string;
      name: string;
      slug: string;
      status: string;
      recordKind: string;
      accessVisibility: string;
      primaryIdentifier: string | null;
      catalogId: string;
      familyId: string;
      categoryId: string;
      catalog: { slug: string; name: string; visibility?: string; tenant: { name: string; slug: string; branding: unknown } };
      family: { name: string; slug: string; kind: string };
      mediaLinks: Array<{ role: string; media: { id: string; filename: string; altText: string; mimeType: string; visibility: string } | null; document: { id: string; title: string; description: string; versionLabel: string; visibility: string; mediaId: string } | null }>;
      relationsFrom: Array<{ relationType: string; condition: string | null; toProduct: { id: string; name: string; slug: string; primaryIdentifier: string | null; status: string } }>;
      labels: Array<{ label: { id: string; name: string; slug: string } }>;
    },
    revision: { id: string; schemaVersionId: string; values: unknown; completion: string; state: string },
    definition: SchemaDefinition,
    evaluated: ReturnType<typeof evaluateProduct>,
    audience: Audience,
    staff: boolean,
  ) {
    const values = (revision.values ?? {}) as Record<string, unknown>;
    const documents = product.mediaLinks
      .filter((link) => link.document && (audience === "internal" || link.document.visibility === "public" || (audience === "customer" && link.document.visibility !== "internal")))
      .map((link) => ({
        id: link.document!.id,
        title: link.document!.title,
        description: link.document!.description,
        version: link.document!.versionLabel,
        mediaId: link.document!.mediaId,
      }));
    const media = product.mediaLinks
      .filter((link) => link.media && (audience === "internal" || link.media.visibility === "public"))
      .map((link) => ({ id: link.media!.id, filename: link.media!.filename, altText: link.media!.altText, role: link.role, mimeType: link.media!.mimeType }));
    const relations = product.relationsFrom
      .filter((relation) => relation.toProduct.status === "published" || staff)
      .filter((relation) => !relation.condition || isTruthy(evaluateExpression(relation.condition, { values, calculated: evaluated.calculated })))
      .map((relation) => ({
        type: relation.relationType,
        id: relation.toProduct.id,
        name: relation.toProduct.name,
        slug: relation.toProduct.slug,
        identifier: relation.toProduct.primaryIdentifier,
      }));
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      status: product.status,
      recordKind: product.recordKind,
      accessVisibility: product.accessVisibility,
      primaryIdentifier: evaluated.identifiers.commercial_name?.value || product.primaryIdentifier,
      catalog: {
        id: product.catalogId,
        slug: product.catalog.slug,
        name: product.catalog.name,
        visibility: product.catalog.visibility ?? "public",
      },
      tenant: { name: product.catalog.tenant.name, slug: product.catalog.tenant.slug, branding: product.catalog.tenant.branding },
      family: { id: product.familyId, name: product.family.name, slug: product.family.slug, kind: product.family.kind },
      categoryId: product.categoryId,
      revisionId: revision.id,
      schemaVersionId: revision.schemaVersionId,
      completion: evaluated.completion,
      schema: staff || audience === "internal" ? definition : this.publicSchema(definition),
      evaluation: evaluated,
      media,
      documents,
      relations,
      labels: product.labels.map((item) => item.label),
    };
  }

  publicSchema(definition: SchemaDefinition): SchemaDefinition {
    const filter = (fields: SchemaDefinition["fields"]): SchemaDefinition["fields"] =>
      fields
        .filter((field) => (field.visibility ?? "public") === "public")
        .map((field) => ({
          ...field,
          fields: field.fields ? filter(field.fields) : undefined,
          columns: field.columns ? filter(field.columns) : undefined,
        }));
    return { ...definition, fields: filter(definition.fields) };
  }

  async getBySlug(principal: Principal, catalogSlug: string, productSlug: string) {
    const catalog = await this.catalogs.resolvePublicCatalog(catalogSlug, undefined, principal);
    const decoded = decodeURIComponent(productSlug);
    const product = await this.prisma.product.findUnique({ where: { catalogId_slug: { catalogId: catalog.id, slug: decoded } } });
    if (product) return this.getProduct(principal, product.id, false);
    return this.getByIdentifier(principal, catalog.id, decoded);
  }

  async getByIdentifierAcrossCatalogs(principal: Principal, identifier: string) {
    const catalogs = await this.prisma.catalog.findMany({
      where: { status: "published" },
      select: { id: true },
    });
    for (const catalog of catalogs) {
      try {
        return await this.getByIdentifier(principal, catalog.id, identifier);
      } catch (error) {
        if (error && typeof error === "object" && "status" in error && (error as { status?: number }).status === 404) {
          continue;
        }
        throw error;
      }
    }
    throw notFound();
  }

  async getByIdentifier(principal: Principal, catalogId: string, identifier: string) {
    const normalized = normalizeIdentifier(identifier);
    const found = await this.prisma.productIdentifier.findFirst({
      where: {
        tenantId: principal.tenantId ?? undefined,
        normalizedValue: normalized,
        product: { catalogId, status: principal.permissions.has("product.read_draft") ? { not: "archived" } : "published" },
      },
      orderBy: [{ isPrimary: "desc" }, { product: { createdAt: "asc" } }],
    });
    if (found) {
      return this.getProduct(principal, found.productId);
    }

    const catalog = await this.prisma.catalog.findUnique({ where: { id: catalogId } });
    if (!catalog) throw notFound();
    const fallback = await this.prisma.productIdentifier.findFirst({
      where: { tenantId: catalog.tenantId, normalizedValue: normalized, product: { catalogId, status: "published" } },
      orderBy: [{ isPrimary: "desc" }, { product: { createdAt: "asc" } }],
    });
    if (fallback) {
      return this.getProduct(principal, fallback.productId);
    }

    // Dynamic variant lookup: explode identifier against published configurable products in this catalog.
    const candidates = await this.prisma.product.findMany({
      where: {
        tenantId: catalog.tenantId,
        catalogId,
        status: "published",
        publishedRevisionId: { not: null },
      },
      orderBy: { createdAt: "asc" },
      include: {
        family: true,
        catalog: { include: { tenant: true } },
        mediaLinks: { include: { media: true, document: { include: { media: true } } }, orderBy: { sortOrder: "asc" } },
        relationsFrom: { include: { toProduct: true }, orderBy: { sortOrder: "asc" } },
        labels: { include: { label: true } },
      },
    });

    const staff = principal.permissions.has("product.read_draft") && principal.tenantId === catalog.tenantId;
    const audience = this.audienceFor(principal);

    for (const product of candidates) {
      if (!staff && !canReadPublishedAccess(principal, product.catalog.visibility, product.accessVisibility)) continue;
      if (!product.publishedRevisionId) continue;
      const revision = await this.prisma.productRevision.findUnique({ where: { id: product.publishedRevisionId } });
      if (!revision) continue;
      const { definition } = await this.schemaFor(revision.schemaVersionId);
      const baseline = (revision.values ?? {}) as Record<string, unknown>;
      let values = baseline;
      if (product.family.kind === "configurable") {
        const exploded = explodeWithSchemes(definition, identifier, baseline);
        if (!exploded.ok) continue;
        values = exploded.values;
      }
      const computed = (revision.computed ?? {}) as { sequences?: Record<string, string> };
      const evaluated = evaluateProduct(definition, values, { audience, sequences: computed.sequences });
      if (evaluated.completion !== "complete" || evaluated.errors.length > 0) continue;
      const matches = Object.values(evaluated.identifiers).some(
        (item) => item?.value && normalizeIdentifier(item.value) === normalized,
      );
      if (!matches) continue;
      return this.presentProduct(product, { ...revision, values: evaluated.values }, definition, evaluated, audience, staff);
    }

    throw notFound();
  }

  /**
   * Topology / planner integration:
   * resolve a catalog commercial name / order code / part number into product data
   * the owning app can apply onto a virtual node, and optionally alert when the
   * node's already-planned configuration does not match that identifier.
   */
  async resolveByIdentifier(
    principal: Principal,
    catalogId: string,
    body: { identifier: string; plannedValues?: Record<string, unknown>; productId?: string },
  ) {
    const identifier = body.identifier?.trim();
    if (!identifier) throw invalid("identifier is required.");

    let productPayload: Awaited<ReturnType<ProductService["getProduct"]>>;
    try {
      if (body.productId) {
        productPayload = await this.getProduct(principal, body.productId);
        if (productPayload.catalog?.id !== catalogId) throw notFound();
      } else {
        productPayload = await this.getByIdentifier(principal, catalogId, identifier);
      }
    } catch (error) {
      if (error && typeof error === "object" && "status" in error && (error as { status?: number }).status === 404) {
        return {
          status: "unresolved" as const,
          alert: true,
          message: "No published catalog product matches that ID.",
          identifier,
          product: null,
          evaluation: null,
          applyValues: null,
          mismatches: [],
        };
      }
      throw error;
    }

    const product = await this.prisma.product.findUnique({ where: { id: productPayload.id } });
    if (!product) throw notFound();
    const staff = principal.permissions.has("product.read_draft") && principal.tenantId === product.tenantId;
    const revisionId = staff && product.draftRevisionId ? product.draftRevisionId : product.publishedRevisionId ?? product.draftRevisionId;
    if (!revisionId) throw notFound();
    const revision = await this.prisma.productRevision.findUnique({ where: { id: revisionId } });
    if (!revision) throw notFound();
    const { definition } = await this.schemaFor(revision.schemaVersionId);
    const audience = this.audienceFor(principal);
    const computed = (revision.computed ?? {}) as { sequences?: Record<string, string> };
    const baseline = (revision.values as Record<string, unknown>) ?? defaultValues(definition);

    const stored = await this.prisma.productIdentifier.findFirst({
      where: {
        tenantId: product.tenantId,
        normalizedValue: normalizeIdentifier(identifier),
        productId: product.id,
      },
    });

    const evaluation = stored
      ? evaluateProduct(definition, baseline, { audience, sequences: computed.sequences })
      : explodeAndEvaluate(definition, identifier, body.plannedValues ?? baseline, { audience, sequences: computed.sequences });

    if ("explodeError" in evaluation && evaluation.explodeError && !stored) {
      return {
        status: "unresolved" as const,
        alert: true,
        message: evaluation.explodeError,
        identifier,
        product: {
          id: productPayload.id,
          name: productPayload.name,
          slug: productPayload.slug,
          primaryIdentifier: productPayload.primaryIdentifier,
          familyName: productPayload.family?.name,
          recordKind: productPayload.recordKind,
        },
        evaluation,
        applyValues: null,
        mismatches: [],
      };
    }

    const comparison = comparePlannedToIdentifier(definition, body.plannedValues, evaluation.values);

    return {
      status: comparison.status,
      alert: comparison.alert,
      message: comparison.message,
      identifier,
      product: {
        id: productPayload.id,
        name: productPayload.name,
        slug: productPayload.slug,
        primaryIdentifier: productPayload.primaryIdentifier,
        familyName: productPayload.family?.name,
        recordKind: productPayload.recordKind,
        catalogSlug: productPayload.catalog?.slug,
      },
      evaluation,
      applyValues: evaluation.values,
      identifiers: evaluation.identifiers,
      calculated: evaluation.calculated,
      details: evaluation.details,
      mismatches: comparison.mismatches,
    };
  }

  async saveDraft(principal: Principal, id: string, values: Record<string, unknown>) {
    if (!principal.tenantId) throw forbidden();
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product?.draftRevisionId) throw notFound();
    const revision = await this.prisma.productRevision.findUnique({ where: { id: product.draftRevisionId } });
    if (!revision) throw notFound();
    const { definition } = await this.schemaFor(revision.schemaVersionId);
    const previous = (revision.computed ?? {}) as { sequences?: Record<string, string> };
    const sequences = await this.allocateSequences(product.tenantId, definition, previous.sequences ?? {});
    const evaluated = evaluateProduct(definition, values, { audience: "internal", sequences });
    if (evaluated.completion !== "invalid") {
      await this.assertUniqueIdentifiers(product.tenantId, product.categoryId, product.id, evaluated.identifiers);
    }
    const computed = { ...evaluated, sequences };
    await this.prisma.productRevision.update({
      where: { id: revision.id },
      data: {
        values: evaluated.values as Prisma.InputJsonValue,
        computed: computed as unknown as Prisma.InputJsonValue,
        completion: evaluated.completion,
      },
    });
    await this.writeIdentifiers(product.tenantId, product.id, revision.id, evaluated.identifiers, "draft");
    await this.indexAttributes(product.tenantId, product.id, revision.id, "draft", definition, evaluated.values);
    const name = typeof values.name === "string" && values.name ? values.name : product.name;
    await this.prisma.product.update({
      where: { id: product.id },
      data: {
        name,
        primaryIdentifier: evaluated.identifiers.commercial_name?.value || product.primaryIdentifier,
        searchText: this.searchText(name, evaluated.identifiers, evaluated.values, definition),
        status: product.status === "published" ? "published" : "draft",
      },
    });
    await this.audit.record({
      tenantId: product.tenantId,
      actorType: principal.type,
      actorId: principal.userId ?? principal.tokenId,
      action: "product.update",
      entityType: "product",
      entityId: product.id,
    });
    return this.getProduct(principal, product.id, true);
  }

  async evaluate(principal: Principal, id: string, body: { values?: Record<string, unknown>; audience?: string; reset?: boolean; resetPath?: string; identifier?: string }) {
    const product = await this.prisma.product.findUnique({ where: { id }, include: { catalog: true } });
    if (!product) throw notFound();
    const staff = principal.permissions.has("product.read_draft") && principal.tenantId === product.tenantId;
    if (!staff && product.status !== "published") throw notFound();
    if (!staff && !canReadPublishedAccess(principal, product.catalog.visibility, product.accessVisibility)) throw notFound();
    const revisionId = staff && product.draftRevisionId ? product.draftRevisionId : product.publishedRevisionId ?? product.draftRevisionId;
    if (!revisionId) throw notFound();
    const revision = await this.prisma.productRevision.findUnique({ where: { id: revisionId } });
    if (!revision) throw notFound();
    const { definition } = await this.schemaFor(revision.schemaVersionId);
    const audience = this.audienceFor(principal, body.audience);
    let values = body.values ?? (revision.values as Record<string, unknown>);
    if (body.reset) values = resetValues(definition, values, body.resetPath);
    const computed = (revision.computed ?? {}) as { sequences?: Record<string, string> };
    if (body.identifier) {
      const stored = await this.prisma.productIdentifier.findFirst({
        where: { tenantId: product.tenantId, normalizedValue: normalizeIdentifier(body.identifier), productId: product.id },
      });
      if (stored) {
        return evaluateProduct(definition, revision.values as Record<string, unknown>, { audience, sequences: computed.sequences });
      }
      return explodeAndEvaluate(definition, body.identifier, values, { audience, sequences: computed.sequences });
    }
    return evaluateProduct(definition, values, { audience, sequences: computed.sequences });
  }

  async publish(principal: Principal, id: string) {
    if (!principal.tenantId) throw forbidden();
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product?.draftRevisionId) throw notFound();
    const draft = await this.prisma.productRevision.findUnique({ where: { id: product.draftRevisionId } });
    if (!draft) throw notFound();
    const { definition } = await this.schemaFor(draft.schemaVersionId);
    const computed = (draft.computed ?? {}) as { sequences?: Record<string, string> };
    const evaluated = evaluateProduct(definition, draft.values as Record<string, unknown>, { audience: "internal", sequences: computed.sequences });
    if (evaluated.completion === "invalid" || evaluated.completion === "incomplete") {
      throw invalid("Only complete valid drafts can be published.", evaluated.errors);
    }
    await this.assertUniqueIdentifiers(product.tenantId, product.categoryId, product.id, evaluated.identifiers);
    const published = await this.prisma.productRevision.create({
      data: {
        tenantId: product.tenantId,
        productId: product.id,
        schemaVersionId: draft.schemaVersionId,
        revisionNumber: draft.revisionNumber + 1,
        state: "published",
        values: draft.values as Prisma.InputJsonValue,
        computed: evaluated as unknown as Prisma.InputJsonValue,
        completion: evaluated.completion,
        createdBy: principal.userId,
        publishedAt: new Date(),
      },
    });
    await this.writeIdentifiers(product.tenantId, product.id, published.id, evaluated.identifiers, "published");
    await this.indexAttributes(product.tenantId, product.id, published.id, "published", definition, evaluated.values);
    await this.prisma.product.update({
      where: { id: product.id },
      data: {
        status: "published",
        publishedRevisionId: published.id,
        primaryIdentifier: evaluated.identifiers.commercial_name?.value || evaluated.identifiers.order_code?.value || product.primaryIdentifier,
        searchText: this.searchText(product.name, evaluated.identifiers, evaluated.values, definition),
      },
    });
    await this.audit.record({
      tenantId: product.tenantId,
      actorType: principal.type,
      actorId: principal.userId,
      action: "product.publish",
      entityType: "product",
      entityId: product.id,
    });
    return this.getProduct(principal, product.id, true);
  }

  async submit(principal: Principal, id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product) throw notFound();
    return this.prisma.product.update({ where: { id }, data: { status: "in_review" } });
  }

  async archive(principal: Principal, id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product) throw notFound();
    await this.audit.record({ tenantId: product.tenantId, actorType: principal.type, actorId: principal.userId, action: "product.archive", entityType: "product", entityId: id });
    return this.prisma.product.update({ where: { id }, data: { status: "archived" } });
  }

  async updateMeta(principal: Principal, id: string, body: Record<string, unknown>) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product) throw notFound();
    const accessVisibility =
      body.accessVisibility === undefined
        ? undefined
        : normalizeAccessVisibility(body.accessVisibility, product.accessVisibility as "public");
    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        name: typeof body.name === "string" ? body.name : undefined,
        categoryId: typeof body.categoryId === "string" ? body.categoryId : undefined,
        recordKind: typeof body.recordKind === "string" ? body.recordKind : undefined,
        accessVisibility,
      },
    });
    if (accessVisibility && accessVisibility !== product.accessVisibility) {
      await this.audit.record({
        tenantId: product.tenantId,
        actorType: principal.type,
        actorId: principal.userId ?? principal.tokenId,
        action: "product.access_visibility.update",
        entityType: "product",
        entityId: product.id,
        before: { accessVisibility: product.accessVisibility },
        after: { accessVisibility },
      });
    }
    return updated;
  }

  async overrideIdentifier(principal: Principal, id: string, body: { kind: string; value?: string | null }) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product?.draftRevisionId) throw notFound();
    if (!body.value) {
      await this.audit.record({ tenantId: product.tenantId, actorType: principal.type, actorId: principal.userId, action: "product.identifier.clear", entityType: "product", entityId: id });
      return this.getProduct(principal, id, true);
    }
    await this.prisma.productIdentifier.updateMany({
      where: { revisionId: product.draftRevisionId, kind: body.kind },
      data: { value: body.value, normalizedValue: normalizeIdentifier(body.value), source: "manual", isPrimary: body.kind === "commercial_name" },
    });
    if (body.kind === "commercial_name") {
      await this.prisma.product.update({ where: { id }, data: { primaryIdentifier: body.value } });
    }
    await this.audit.record({
      tenantId: product.tenantId,
      actorType: principal.type,
      actorId: principal.userId,
      action: "product.identifier.override",
      entityType: "product",
      entityId: id,
      after: body,
    });
    return this.getProduct(principal, id, true);
  }

  async setRelations(principal: Principal, id: string, relations: Array<{ toProductId: string; relationType: string; condition?: string; sortOrder?: number }>) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product) throw notFound();
    await this.prisma.productRelation.deleteMany({ where: { fromProductId: id } });
    if (relations.length) {
      await this.prisma.productRelation.createMany({
        data: relations.map((relation, index) => ({
          tenantId: product.tenantId,
          fromProductId: id,
          toProductId: relation.toProductId,
          relationType: relation.relationType,
          condition: relation.condition,
          sortOrder: relation.sortOrder ?? index,
        })),
      });
    }
    return this.getProduct(principal, id, true);
  }

  async setMedia(principal: Principal, id: string, links: Array<{ mediaId?: string; documentId?: string; role?: string; sortOrder?: number }>) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId: principal.tenantId } });
    if (!product) throw notFound();
    await this.prisma.productMediaLink.deleteMany({ where: { productId: id } });
    if (links.length) {
      await this.prisma.productMediaLink.createMany({
        data: links.map((link, index) => ({
          tenantId: product.tenantId,
          productId: id,
          mediaId: link.mediaId,
          documentId: link.documentId,
          role: link.role ?? "gallery",
          sortOrder: link.sortOrder ?? index,
        })),
      });
    }
    return this.getProduct(principal, id, true);
  }

  async compare(principal: Principal, catalogId: string, ids: string[]) {
    const selected = ids.slice(0, 4);
    const products: Array<Awaited<ReturnType<ProductService["getProduct"]>>> = [];
    for (const id of selected) {
      products.push(await this.getProduct(principal, id));
    }
    const labels = new Set<string>();
    for (const product of products) {
      for (const section of product.evaluation.details) {
        for (const row of section.rows) labels.add(row.label);
      }
    }
    return {
      products: products.map((product) => ({ id: product.id, name: product.name, identifier: product.primaryIdentifier })),
      rows: [...labels].map((label) => ({
        label,
        values: products.map((product) => {
          for (const section of product.evaluation.details) {
            const row = section.rows.find((item) => item.label === label);
            if (row) return row.value;
          }
          return "";
        }),
      })),
    };
  }

  async createShare(principal: Principal, id: string, values: Record<string, unknown>) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw notFound();
    const evaluated = await this.evaluate(principal, id, { values });
    const share = await this.prisma.configurationShare.create({
      data: {
        tenantId: product.tenantId,
        publicCode: slugify(`${Date.now()}-${Math.random().toString(36).slice(2, 10)}`) + Math.random().toString(36).slice(2, 8),
        productId: product.id,
        schemaVersionId: product.publishedRevisionId ?? product.draftRevisionId ?? "",
        values: values as Prisma.InputJsonValue,
        identifiers: evaluated.identifiers as unknown as Prisma.InputJsonValue,
      },
    });
    return { code: share.publicCode, identifiers: evaluated.identifiers };
  }

  async getShare(principal: Principal, code: string) {
    const share = await this.prisma.configurationShare.findUnique({ where: { publicCode: code } });
    if (!share) throw notFound();
    const product = await this.getProduct(principal, share.productId);
    const evaluation = await this.evaluate(principal, share.productId, { values: share.values as Record<string, unknown> });
    return { share: { code: share.publicCode, values: share.values, identifiers: share.identifiers }, product, evaluation };
  }
}

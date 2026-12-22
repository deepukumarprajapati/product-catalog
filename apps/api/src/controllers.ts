import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Request, Response } from "express";
import { createHash, randomUUID } from "crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "fs";
import { join, resolve } from "path";
import PDFDocument from "pdfkit";
import { PrismaService } from "./prisma.service";
import { CatalogService } from "./catalog.service";
import { ProductService } from "./product.service";
import { AuditService } from "./audit.service";
import { Public, RequirePermission, hashPassword, hashToken, randomToken, signAccessToken, verifyPassword, checkRateLimit, type Principal } from "./auth";
import { invalid, notFound, unauthenticated, slugify } from "./common";
import type { SchemaDefinition } from "@atlas/schema";

type AuthedRequest = Request & { principal: Principal; cookies: Record<string, string>; requestId?: string };

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
  };
}

@Controller("api/v1")
export class ApiController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogs: CatalogService,
    private readonly products: ProductService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get("health")
  health() {
    return { status: "ok" };
  }

  @Public()
  @Get("health/ready")
  async ready() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: "ready" };
  }

  @Public()
  @Post("auth/login")
  async login(@Body() body: { email: string; password: string; tenantSlug?: string }, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    checkRateLimit(`login:${req.ip}:${body.email ?? ""}`, 12, 15 * 60 * 1000);
    const users = await this.prisma.user.findMany({
      where: {
        email: (body.email ?? "").toLowerCase(),
        ...(body.tenantSlug ? { tenant: { slug: body.tenantSlug } } : {}),
      },
      include: { tenant: true },
    });
    const user = users.length === 1 ? users[0] : users.find((item) => item.tenant.slug === body.tenantSlug);
    if (!user || !user.passwordHash || user.status !== "active") {
      await this.audit.record({ actorType: "anonymous", action: "auth.login_failed", entityType: "user", entityId: body.email });
      throw unauthenticated("Email or password is incorrect.");
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) throw unauthenticated("Email or password is incorrect.");
    const valid = await verifyPassword(user.passwordHash, body.password ?? "");
    if (!valid) {
      const failedLogins = user.failedLogins + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLogins, lockedUntil: failedLogins >= 8 ? new Date(Date.now() + 15 * 60 * 1000) : null },
      });
      throw unauthenticated("Email or password is incorrect.");
    }
    const refresh = randomToken();
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        tenantId: user.tenantId,
        familyId: randomUUID(),
        refreshTokenHash: hashToken(refresh),
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        userAgent: req.headers["user-agent"],
      },
    });
    await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
    const accessToken = signAccessToken({ sub: user.id, tid: user.tenantId, sid: session.id, typ: "user" });
    res.cookie("atlas_refresh", refresh, { ...cookieOptions(), maxAge: 14 * 24 * 60 * 60 * 1000 });
    res.cookie("atlas_session", session.id, { ...cookieOptions(), maxAge: 14 * 24 * 60 * 60 * 1000 });
    await this.audit.record({ tenantId: user.tenantId, actorType: "user", actorId: user.id, action: "auth.login", entityType: "session", entityId: session.id });
    return { accessToken, user: { id: user.id, email: user.email, displayName: user.displayName, tenantSlug: user.tenant.slug } };
  }

  @Public()
  @Post("auth/refresh")
  async refresh(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    const refresh = req.cookies?.atlas_refresh;
    const sessionId = req.cookies?.atlas_session;
    if (!refresh || !sessionId) throw unauthenticated();
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) throw unauthenticated();
    if (session.refreshTokenHash !== hashToken(refresh)) {
      await this.prisma.session.updateMany({ where: { familyId: session.familyId }, data: { revokedAt: new Date() } });
      throw unauthenticated();
    }
    if (session.replacedById) {
      await this.prisma.session.updateMany({ where: { familyId: session.familyId }, data: { revokedAt: new Date() } });
      throw unauthenticated();
    }
    const nextRefresh = randomToken();
    const next = await this.prisma.session.create({
      data: {
        userId: session.userId,
        tenantId: session.tenantId,
        familyId: session.familyId,
        refreshTokenHash: hashToken(nextRefresh),
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        userAgent: req.headers["user-agent"],
      },
    });
    await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date(), replacedById: next.id } });
    const accessToken = signAccessToken({ sub: session.userId, tid: session.tenantId, sid: next.id, typ: "user" });
    res.cookie("atlas_refresh", nextRefresh, { ...cookieOptions(), maxAge: 14 * 24 * 60 * 60 * 1000 });
    res.cookie("atlas_session", next.id, { ...cookieOptions(), maxAge: 14 * 24 * 60 * 60 * 1000 });
    return { accessToken };
  }

  @Post("auth/logout")
  async logout(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    if (req.principal.sessionId) {
      await this.prisma.session.update({ where: { id: req.principal.sessionId }, data: { revokedAt: new Date() } });
    }
    res.clearCookie("atlas_refresh", cookieOptions());
    res.clearCookie("atlas_session", cookieOptions());
    return { ok: true };
  }

  @Get("auth/me")
  async me(@Req() req: AuthedRequest) {
    const membership = req.principal.userId
      ? await this.prisma.membership.findUnique({ where: { tenantId_userId: { tenantId: req.principal.tenantId!, userId: req.principal.userId } } })
      : null;
    return {
      type: req.principal.type,
      userId: req.principal.userId,
      email: req.principal.email,
      displayName: req.principal.displayName,
      tenantId: req.principal.tenantId,
      roles: req.principal.roles,
      permissions: [...req.principal.permissions],
      audience: req.principal.audience,
      membership,
    };
  }

  @Public()
  @Post("auth/password/forgot")
  async forgot(@Body() body: { email: string }) {
    const user = await this.prisma.user.findFirst({ where: { email: (body.email ?? "").toLowerCase() } });
    if (user) {
      const token = randomToken();
      await this.prisma.passwordReset.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      });
      return { ok: true, resetToken: process.env.NODE_ENV === "production" ? undefined : token };
    }
    return { ok: true };
  }

  @Public()
  @Post("auth/password/reset")
  async resetPassword(@Body() body: { token: string; password: string }) {
    if (!body.password || body.password.length < 12) throw invalid("Password must be at least 12 characters.");
    const record = await this.prisma.passwordReset.findFirst({ where: { tokenHash: hashToken(body.token ?? ""), usedAt: null } });
    if (!record || record.expiresAt < new Date()) throw invalid("Reset token is invalid.");
    await this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash: await hashPassword(body.password) } });
    await this.prisma.passwordReset.update({ where: { id: record.id }, data: { usedAt: new Date() } });
    await this.prisma.session.updateMany({ where: { userId: record.userId }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  @Public()
  @Post("auth/invite/accept")
  async acceptInvite(@Body() body: { token: string; password: string; displayName?: string }) {
    if (!body.password || body.password.length < 12) throw invalid("Password must be at least 12 characters.");
    const invite = await this.prisma.inviteToken.findFirst({ where: { tokenHash: hashToken(body.token ?? ""), usedAt: null } });
    if (!invite || invite.expiresAt < new Date()) throw invalid("Invite is invalid.");
    const user = await this.prisma.user.create({
      data: {
        tenantId: invite.tenantId,
        email: invite.email.toLowerCase(),
        displayName: body.displayName || invite.email,
        passwordHash: await hashPassword(body.password),
        status: "active",
      },
    });
    await this.prisma.membership.create({ data: { tenantId: invite.tenantId, userId: user.id, roles: invite.roles, catalogIds: [] } });
    await this.prisma.inviteToken.update({ where: { id: invite.id }, data: { usedAt: new Date() } });
    return { ok: true };
  }

  @Get("tenant")
  async tenant(@Req() req: AuthedRequest) {
    return this.prisma.tenant.findUnique({ where: { id: req.principal.tenantId } });
  }

  @RequirePermission("tenant.manage")
  @Patch("tenant")
  async updateTenant(@Req() req: AuthedRequest, @Body() body: { name?: string; branding?: unknown; settings?: unknown }) {
    return this.prisma.tenant.update({
      where: { id: req.principal.tenantId },
      data: {
        name: body.name,
        branding: body.branding as object | undefined,
        settings: body.settings as object | undefined,
      },
    });
  }

  @RequirePermission("user.manage")
  @Get("users")
  users(@Req() req: AuthedRequest) {
    return this.prisma.user.findMany({
      where: { tenantId: req.principal.tenantId },
      select: { id: true, email: true, displayName: true, status: true, lastLoginAt: true, memberships: true },
      orderBy: { email: "asc" },
    });
  }

  @RequirePermission("user.manage")
  @Post("users/invites")
  async invite(@Req() req: AuthedRequest, @Body() body: { email: string; roles: string[] }) {
    const token = randomToken();
    await this.prisma.inviteToken.create({
      data: {
        tenantId: req.principal.tenantId!,
        email: body.email.toLowerCase(),
        tokenHash: hashToken(token),
        roles: body.roles?.length ? body.roles : ["product_editor"],
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    return { token };
  }

  @RequirePermission("user.manage")
  @Patch("users/:id")
  updateUser(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { status?: string; displayName?: string }) {
    return this.prisma.user.updateMany({ where: { id, tenantId: req.principal.tenantId }, data: { status: body.status, displayName: body.displayName } });
  }

  @RequirePermission("role.manage")
  @Put("users/:id/roles")
  async setRoles(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { roles: string[]; catalogIds?: string[] }) {
    await this.prisma.membership.updateMany({
      where: { userId: id, tenantId: req.principal.tenantId },
      data: { roles: body.roles ?? [], catalogIds: body.catalogIds ?? [] },
    });
    return { ok: true };
  }

  @RequirePermission("role.manage")
  @Get("roles")
  roles() {
    return ["tenant_owner", "catalog_admin", "product_editor", "reviewer", "internal_viewer", "sales_user", "customer_user", "api_manager"].map((name) => ({ name }));
  }

  @RequirePermission("token.manage")
  @Get("tokens")
  tokens(@Req() req: AuthedRequest) {
    return this.prisma.accessToken.findMany({
      where: { tenantId: req.principal.tenantId },
      select: { id: true, name: true, tokenPrefix: true, scopes: true, catalogIds: true, visibility: true, expiresAt: true, lastUsedAt: true, revokedAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
  }

  @RequirePermission("token.manage")
  @Post("tokens")
  async createToken(@Req() req: AuthedRequest, @Body() body: { name: string; scopes: string[]; catalogIds?: string[]; visibility?: string; expiresAt?: string }) {
    const scopes = (body.scopes ?? []).filter((scope) => req.principal.permissions.has(scope) || scope.startsWith("catalog.read") || scope === "configuration.evaluate" || scope === "media.read");
    const id = randomUUID();
    const secret = randomToken();
    const token = `atl_live_${id}_${secret}`;
    const record = await this.prisma.accessToken.create({
      data: {
        id,
        tenantId: req.principal.tenantId!,
        name: body.name,
        tokenPrefix: `atl_live_${id}`,
        tokenHash: hashToken(token),
        scopes,
        catalogIds: body.catalogIds ?? [],
        visibility: body.visibility ?? "public",
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
        createdBy: req.principal.userId ?? "system",
      },
    });
    await this.audit.record({ tenantId: req.principal.tenantId, actorType: "user", actorId: req.principal.userId, action: "token.create", entityType: "token", entityId: record.id });
    return { id: record.id, name: record.name, token, scopes: record.scopes };
  }

  @RequirePermission("token.manage")
  @Post("tokens/:id/revoke")
  async revokeToken(@Req() req: AuthedRequest, @Param("id") id: string) {
    await this.prisma.accessToken.updateMany({ where: { id, tenantId: req.principal.tenantId }, data: { revokedAt: new Date() } });
    await this.audit.record({ tenantId: req.principal.tenantId, actorType: "user", actorId: req.principal.userId, action: "token.revoke", entityType: "token", entityId: id });
    return { ok: true };
  }

  @Get("catalogs")
  listCatalogs(@Req() req: AuthedRequest) {
    return this.catalogs.listCatalogs(req.principal);
  }

  @Public()
  @Get("public/catalogs")
  publicCatalogs(@Req() req: AuthedRequest) {
    return this.catalogs.listCatalogs(req.principal.type === "anonymous" ? req.principal : { ...req.principal, type: "anonymous" });
  }

  @RequirePermission("catalog.manage")
  @Post("catalogs")
  createCatalog(@Req() req: AuthedRequest, @Body() body: { name: string; slug?: string; visibility?: string; description?: string }) {
    return this.catalogs.createCatalog(req.principal, body);
  }

  @Get("catalogs/:id")
  getCatalog(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.getCatalog(req.principal, id);
  }

  @RequirePermission("catalog.manage")
  @Patch("catalogs/:id")
  updateCatalog(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.catalogs.updateCatalog(req.principal, id, body);
  }

  @RequirePermission("catalog.manage")
  @Post("catalogs/:id/publish")
  publishCatalog(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.publishCatalog(req.principal, id);
  }

  @Get("catalogs/:id/categories")
  categories(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.categoryTree(req.principal, id, true);
  }

  @RequirePermission("category.manage")
  @Post("catalogs/:id/categories")
  createCategory(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { name: string; slug?: string; parentId?: string; description?: string }) {
    return this.catalogs.createCategory(req.principal, id, body);
  }

  @RequirePermission("category.manage")
  @Patch("categories/:id")
  updateCategory(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.catalogs.updateCategory(req.principal, id, body);
  }

  @RequirePermission("category.manage")
  @Post("categories/:id/archive")
  archiveCategory(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.archiveCategory(req.principal, id);
  }

  @Get("catalogs/:id/families")
  families(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.listFamilies(req.principal, id);
  }

  @RequirePermission("schema.manage")
  @Post("catalogs/:id/families")
  createFamily(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { name: string; categoryId: string; slug?: string; kind?: string }) {
    return this.catalogs.createFamily(req.principal, id, body);
  }

  @Get("families/:id")
  family(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.getFamily(req.principal, id);
  }

  @RequirePermission("schema.manage")
  @Patch("families/:id")
  updateFamily(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.catalogs.updateFamily(req.principal, id, body);
  }

  @RequirePermission("schema.manage")
  @Post("families/:id/schemas")
  createSchema(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: SchemaDefinition) {
    return this.catalogs.createSchema(req.principal, id, body);
  }

  @Get("schemas/:id")
  schema(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.getSchema(req.principal, id);
  }

  @RequirePermission("schema.manage")
  @Put("schemas/:id")
  saveSchema(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: SchemaDefinition) {
    return this.catalogs.saveSchema(req.principal, id, body);
  }

  @RequirePermission("schema.manage")
  @Post("schemas/:id/validate")
  validateSchema(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.validateSchemaVersion(req.principal, id);
  }

  @RequirePermission("schema.publish")
  @Post("schemas/:id/publish")
  publishSchema(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.publishSchema(req.principal, id);
  }

  @Get("catalogs/:id/labels")
  labels(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.catalogs.listLabels(req.principal, id);
  }

  @RequirePermission("catalog.manage")
  @Post("catalogs/:id/labels")
  createLabel(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { name: string; slug?: string }) {
    return this.catalogs.createLabel(req.principal, id, body);
  }

  @Get("catalogs/:id/products")
  productsList(@Req() req: AuthedRequest, @Param("id") id: string, @Query() query: Record<string, unknown>) {
    return this.products.listProducts(req.principal, id, query);
  }

  @RequirePermission("product.create")
  @Post("families/:id/products")
  createProduct(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { name: string; slug?: string; recordKind?: string; categoryId?: string; values?: Record<string, unknown> }) {
    return this.products.createProduct(req.principal, id, body);
  }

  @Get("products/:id")
  product(@Req() req: AuthedRequest, @Param("id") id: string, @Query("draft") draft?: string) {
    return this.products.getProduct(req.principal, id, draft === "true");
  }

  @RequirePermission("product.update")
  @Patch("products/:id")
  updateProduct(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: Record<string, unknown>) {
    return this.products.updateMeta(req.principal, id, body);
  }

  @RequirePermission("product.read_draft")
  @Get("products/:id/draft")
  draft(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.products.getProduct(req.principal, id, true);
  }

  @RequirePermission("product.update")
  @Put("products/:id/draft")
  saveDraft(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { values: Record<string, unknown> }) {
    return this.products.saveDraft(req.principal, id, body.values ?? {});
  }

  @RequirePermission("product.submit")
  @Post("products/:id/submit")
  submit(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.products.submit(req.principal, id);
  }

  @RequirePermission("product.publish")
  @Post("products/:id/publish")
  publishProduct(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.products.publish(req.principal, id);
  }

  @RequirePermission("product.archive")
  @Post("products/:id/archive")
  archiveProduct(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.products.archive(req.principal, id);
  }

  @RequirePermission("product.identifier.override")
  @Post("products/:id/identifier-override")
  override(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { kind: string; value?: string | null }) {
    return this.products.overrideIdentifier(req.principal, id, body);
  }

  @RequirePermission("product.update")
  @Put("products/:id/relations")
  relations(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { relations: Array<{ toProductId: string; relationType: string; condition?: string }> }) {
    return this.products.setRelations(req.principal, id, body.relations ?? []);
  }

  @RequirePermission("product.update")
  @Put("products/:id/media")
  setMedia(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { links: Array<{ mediaId?: string; documentId?: string; role?: string }> }) {
    return this.products.setMedia(req.principal, id, body.links ?? []);
  }

  @Public()
  @Post("products/:id/evaluate")
  evaluate(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { values?: Record<string, unknown>; audience?: string; reset?: boolean; resetPath?: string; identifier?: string }) {
    checkRateLimit(`evaluate:${req.ip}`, 120, 60 * 1000);
    return this.products.evaluate(req.principal, id, body ?? {});
  }

  @Public()
  @Post("products/:id/explode")
  explode(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { identifier: string; values?: Record<string, unknown> }) {
    return this.products.evaluate(req.principal, id, { identifier: body.identifier, values: body.values });
  }

  @Public()
  @Post("products/:id/reset")
  reset(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { values?: Record<string, unknown>; path?: string }) {
    return this.products.evaluate(req.principal, id, { values: body.values, reset: true, resetPath: body.path });
  }

  @Public()
  @Post("products/:id/shares")
  share(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { values: Record<string, unknown> }) {
    return this.products.createShare(req.principal, id, body.values ?? {});
  }

  @Public()
  @Get("shares/:code")
  getShare(@Req() req: AuthedRequest, @Param("code") code: string) {
    return this.products.getShare(req.principal, code);
  }

  @Public()
  @Post("catalogs/:id/compare")
  compare(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { ids: string[] }) {
    return this.products.compare(req.principal, id, body.ids ?? []);
  }

  @Public()
  @Get("catalogs/:id/search")
  search(@Req() req: AuthedRequest, @Param("id") id: string, @Query() query: Record<string, unknown>) {
    return this.products.listProducts(req.principal, id, query);
  }

  @Public()
  @Get("public/catalogs/:slug")
  async publicCatalog(@Req() req: AuthedRequest, @Param("slug") slug: string, @Query("tenant") tenant?: string) {
    return this.catalogs.resolvePublicCatalog(slug, tenant, req.principal);
  }

  @Public()
  @Get("public/catalogs/:slug/categories")
  async publicCategories(@Req() req: AuthedRequest, @Param("slug") slug: string) {
    const catalog = await this.catalogs.resolvePublicCatalog(slug, undefined, req.principal);
    return this.catalogs.categoryTree(req.principal, catalog.id, false);
  }

  @Public()
  @Get("public/catalogs/:slug/products")
  async publicProducts(@Req() req: AuthedRequest, @Param("slug") slug: string, @Query() query: Record<string, unknown>) {
    const catalog = await this.catalogs.resolvePublicCatalog(slug, undefined, req.principal);
    return this.products.listProducts(req.principal, catalog.id, query);
  }

  @Public()
  @Get("public/catalogs/:slug/products/:productSlug")
  publicProduct(@Req() req: AuthedRequest, @Param("slug") slug: string, @Param("productSlug") productSlug: string) {
    return this.products.getBySlug(req.principal, slug, productSlug);
  }

  @Public()
  @Get("product/detail/:identifier")
  async publicProductDetailById(@Req() req: AuthedRequest, @Param("identifier") identifier: string) {
    const product = await this.products.getByIdentifierAcrossCatalogs(req.principal, decodeURIComponent(identifier));
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      status: product.status,
      primaryIdentifier: product.primaryIdentifier,
      completion: product.completion ?? product.evaluation?.completion,
      catalog: product.catalog,
      family: product.family,
      identifiers: product.evaluation?.identifiers ?? {},
      values: product.evaluation?.values ?? {},
      calculated: product.evaluation?.calculated ?? {},
      details: product.evaluation?.details ?? [],
    };
  }

  @Public()
  @Get("public/catalogs/:slug/id/:identifier")
  async publicIdentifier(@Req() req: AuthedRequest, @Param("slug") slug: string, @Param("identifier") identifier: string) {
    const catalog = await this.catalogs.resolvePublicCatalog(slug, undefined, req.principal);
    const product = await this.products.getByIdentifier(req.principal, catalog.id, decodeURIComponent(identifier));
    // Lookup-by-ID returns resolved values only — not the form schema (use product slug route for configurator).
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      status: product.status,
      primaryIdentifier: product.primaryIdentifier,
      completion: product.completion ?? product.evaluation?.completion,
      catalog: product.catalog,
      family: product.family,
      identifiers: product.evaluation?.identifiers ?? {},
      values: product.evaluation?.values ?? {},
      calculated: product.evaluation?.calculated ?? {},
      details: product.evaluation?.details ?? [],
    };
  }

  /**
   * Topology / planner apps: apply a catalog ID to a virtual node.
   * - No plannedValues → status "applied" with values to put on the node
   * - plannedValues that match the ID → status "matched"
   * - plannedValues that conflict with the ID → status "mismatched" + alert + field diffs
   */
  @Public()
  @Post("public/catalogs/:slug/resolve")
  async publicResolve(
    @Req() req: AuthedRequest,
    @Param("slug") slug: string,
    @Body() body: { identifier: string; plannedValues?: Record<string, unknown>; productId?: string },
  ) {
    checkRateLimit(`resolve:${req.ip}`, 120, 60 * 1000);
    const catalog = await this.catalogs.resolvePublicCatalog(slug, undefined, req.principal);
    return this.products.resolveByIdentifier(req.principal, catalog.id, body ?? { identifier: "" });
  }

  @Public()
  @Get("products/:id/datasheet")
  async datasheet(@Req() req: AuthedRequest, @Param("id") id: string, @Res() res: Response) {
    const product = await this.products.getProduct(req.principal, id, false);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${product.slug}.pdf"`);
    const doc = new PDFDocument({ margin: 48 });
    doc.pipe(res);
    doc.fontSize(18).text(product.tenant.name);
    doc.moveDown(0.4);
    doc.fontSize(16).text(product.name);
    doc.fontSize(12).text(`Identifier: ${product.primaryIdentifier ?? ""}`);
    doc.moveDown();
    for (const section of product.evaluation.details) {
      doc.fontSize(13).text(section.label);
      doc.moveDown(0.2);
      for (const row of section.rows) {
        if (row.kind === "table" && row.table) {
          doc.fontSize(10).text(row.label);
          for (const item of row.table) doc.text(Object.values(item).join(" | "));
        } else {
          doc.fontSize(10).text(`${row.label}: ${row.value}`);
        }
      }
      doc.moveDown(0.6);
    }
    doc.end();
  }

  @RequirePermission("media.manage")
  @Post("media")
  @UseInterceptors(FileInterceptor("file"))
  async upload(@Req() req: AuthedRequest, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw invalid("Choose a file to upload.");
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "application/pdf", "text/plain", "application/json"];
    if (!allowed.includes(file.mimetype)) throw invalid("This file type is not supported.");
    const limit = file.mimetype.startsWith("image/") ? 10 * 1024 * 1024 : 25 * 1024 * 1024;
    if (file.size > limit) throw invalid("The file is larger than the allowed size.");
    const id = randomUUID();
    const storageDir = resolve(process.cwd(), process.env.STORAGE_DIR ?? "../../storage");
    const key = join("tenants", req.principal.tenantId!, "assets", id, file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_"));
    mkdirSync(join(storageDir, "tenants", req.principal.tenantId!, "assets", id), { recursive: true });
    writeFileSync(join(storageDir, key), file.buffer);
    return this.prisma.mediaAsset.create({
      data: {
        id,
        tenantId: req.principal.tenantId!,
        storageKey: key,
        filename: file.originalname,
        mimeType: file.mimetype,
        byteSize: file.size,
        checksum: createHash("sha256").update(file.buffer).digest("hex"),
      },
    });
  }

  @Get("media")
  listMedia(@Req() req: AuthedRequest) {
    return this.prisma.mediaAsset.findMany({ where: { tenantId: req.principal.tenantId }, orderBy: { createdAt: "desc" } });
  }

  @Public()
  @Get("media/:id")
  async media(@Req() req: AuthedRequest, @Param("id") id: string, @Res() res: Response) {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) throw notFound();
    if (asset.visibility !== "public" && req.principal.tenantId !== asset.tenantId) throw notFound();
    const storageDir = resolve(process.cwd(), process.env.STORAGE_DIR ?? "../../storage");
    const filePath = join(storageDir, asset.storageKey);
    if (!existsSync(filePath)) throw notFound();
    res.setHeader("Content-Type", asset.mimeType);
    res.send(readFileSync(filePath));
  }

  @RequirePermission("media.manage")
  @Post("documents")
  async createDocument(@Req() req: AuthedRequest, @Body() body: { mediaId: string; title: string; description?: string; versionLabel?: string }) {
    return this.prisma.documentAsset.create({
      data: {
        tenantId: req.principal.tenantId!,
        mediaId: body.mediaId,
        title: body.title,
        description: body.description ?? "",
        versionLabel: body.versionLabel ?? "",
      },
    });
  }

  @RequirePermission("audit.read")
  @Get("audit")
  auditList(@Req() req: AuthedRequest, @Query() query: Record<string, string>) {
    return this.prisma.auditEvent.findMany({
      where: {
        tenantId: req.principal.tenantId,
        ...(query.entityType ? { entityType: query.entityType } : {}),
        ...(query.action ? { action: query.action } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  }

  @RequirePermission("export.run")
  @Post("catalogs/:id/exports")
  async exportCatalog(@Req() req: AuthedRequest, @Param("id") id: string) {
    const products = await this.prisma.product.findMany({ where: { catalogId: id, tenantId: req.principal.tenantId }, include: { revisions: true } });
    const job = await this.prisma.jobRecord.create({
      data: {
        tenantId: req.principal.tenantId!,
        type: "export",
        status: "completed",
        progress: 100,
        createdBy: req.principal.userId,
        result: { products: products.map((item) => ({ id: item.id, name: item.name, slug: item.slug, status: item.status, identifier: item.primaryIdentifier })) },
      },
    });
    return job;
  }

  @RequirePermission("export.run")
  @Get("exports/:id")
  exportJob(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.prisma.jobRecord.findFirst({ where: { id, tenantId: req.principal.tenantId } });
  }

  @RequirePermission("import.run")
  @Post("catalogs/:id/imports")
  async importCatalog(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: { familyId: string; rows: Array<{ name: string; values: Record<string, unknown> }> }) {
    const errors: Array<{ row: number; message: string }> = [];
    const created: string[] = [];
    for (const [index, row] of (body.rows ?? []).entries()) {
      try {
        const product = await this.products.createProduct(req.principal, body.familyId, { name: row.name, values: row.values });
        created.push(product.id);
      } catch (error) {
        errors.push({ row: index + 1, message: error instanceof Error ? error.message : "Import failed." });
      }
    }
    return this.prisma.jobRecord.create({
      data: {
        tenantId: req.principal.tenantId!,
        type: "import",
        status: errors.length ? "completed_with_errors" : "completed",
        progress: 100,
        createdBy: req.principal.userId,
        result: { created, errors, catalogId: id },
      },
    });
  }

  @RequirePermission("import.run")
  @Get("imports/:id")
  importJob(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.prisma.jobRecord.findFirst({ where: { id, tenantId: req.principal.tenantId } });
  }

  @Public()
  @Post("public/inquiries")
  async inquiry(@Body() body: { tenantSlug?: string; productId?: string; name: string; email: string; message: string; identifier?: string }) {
    const tenant = await this.prisma.tenant.findFirst({ where: body.tenantSlug ? { slug: body.tenantSlug } : { slug: "northline" } });
    if (!tenant) throw notFound();
    return this.prisma.inquiry.create({
      data: {
        tenantId: tenant.id,
        productId: body.productId,
        name: body.name,
        email: body.email,
        message: body.message,
        identifier: body.identifier ?? "",
      },
    });
  }

  @Get("inquiries")
  inquiries(@Req() req: AuthedRequest) {
    return this.prisma.inquiry.findMany({ where: { tenantId: req.principal.tenantId }, orderBy: { createdAt: "desc" } });
  }

  @Get("dashboard")
  async dashboard(@Req() req: AuthedRequest) {
    const tenantId = req.principal.tenantId!;
    const [drafts, published, review, products] = await Promise.all([
      this.prisma.product.count({ where: { tenantId, status: "draft" } }),
      this.prisma.product.count({ where: { tenantId, status: "published" } }),
      this.prisma.product.count({ where: { tenantId, status: "in_review" } }),
      this.prisma.product.count({ where: { tenantId } }),
    ]);
    return { drafts, published, review, products };
  }
}

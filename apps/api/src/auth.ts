import { CanActivate, ExecutionContext, Injectable, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { createHash, randomBytes } from "crypto";
import type { Request } from "express";
import * as jwt from "jsonwebtoken";
import { hash, verify } from "@node-rs/argon2";
import { hasPermission, permissionsForRoles, type Audience } from "@atlas/shared";
import { PrismaService } from "./prisma.service";
import { forbidden, unauthenticated } from "./common";

export const IS_PUBLIC = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const PERMISSION_KEY = "permission";
export const RequirePermission = (permission: string) => SetMetadata(PERMISSION_KEY, permission);

export type Principal = {
  type: "anonymous" | "user" | "token";
  tenantId?: string;
  userId?: string;
  tokenId?: string;
  sessionId?: string;
  roles: string[];
  permissions: Set<string>;
  catalogIds: string[];
  audience: Audience;
  customerGroupId?: string | null;
  email?: string;
  displayName?: string;
};

export function hashToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("hex");
}

export async function hashPassword(password: string) {
  return hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(hashValue: string, password: string) {
  return verify(hashValue, password);
}

export function signAccessToken(payload: Record<string, unknown>) {
  return jwt.sign(payload, process.env.AUTH_SECRET ?? "atlas-local-development-secret-change-me", { expiresIn: "15m" });
}

export function readAccessToken(token: string) {
  return jwt.verify(token, process.env.AUTH_SECRET ?? "atlas-local-development-secret-change-me") as jwt.JwtPayload;
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || current.resetAt < now) {
    loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  current.count += 1;
  if (current.count > limit) {
    const error = new Error("Too many requests.");
    (error as Error & { status?: number }).status = 429;
    throw error;
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { principal?: Principal }>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    const permission = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    try {
      request.principal = await this.resolve(request);
    } catch (error) {
      // Stale/invalid Bearer must not block public routes such as login.
      if (isPublic) {
        request.principal = {
          type: "anonymous",
          roles: [],
          permissions: new Set(["catalog.read_published", "configuration.evaluate", "inquiry.create"]),
          catalogIds: [],
          audience: "public",
        };
      } else {
        throw error;
      }
    }
    if (!isPublic && request.principal.type === "anonymous") throw unauthenticated();
    if (permission && !request.principal.permissions.has(permission) && request.principal.type !== "anonymous") {
      throw forbidden();
    }
    if (permission && request.principal.type === "anonymous" && !isPublic) throw unauthenticated();
    return true;
  }

  private async resolve(request: Request): Promise<Principal> {
    const header = request.headers.authorization;
    const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    const cookieToken = (request as Request & { cookies?: Record<string, string> }).cookies?.atlas_access;
    const token = bearer || cookieToken;
    if (!token) {
      return {
        type: "anonymous",
        roles: [],
        permissions: new Set(["catalog.read_published", "configuration.evaluate", "inquiry.create"]),
        catalogIds: [],
        audience: "public",
      };
    }

    if (token.startsWith("atl_live_")) {
      const record = await this.prisma.accessToken.findFirst({
        where: { tokenHash: hashToken(token), revokedAt: null },
      });
      if (!record || (record.expiresAt && record.expiresAt < new Date())) throw unauthenticated("The access token is invalid.");
      await this.prisma.accessToken.update({ where: { id: record.id }, data: { lastUsedAt: new Date() } });
      const audience: Audience = record.visibility === "internal" ? "internal" : record.visibility === "customer" ? "customer" : "public";
      return {
        type: "token",
        tenantId: record.tenantId,
        tokenId: record.id,
        roles: [],
        permissions: new Set(record.scopes),
        catalogIds: record.catalogIds,
        audience,
      };
    }

    try {
      const payload = readAccessToken(token);
      const session = await this.prisma.session.findUnique({ where: { id: String(payload.sid) } });
      if (!session || session.revokedAt || session.expiresAt < new Date()) throw unauthenticated();
      const user = await this.prisma.user.findUnique({ where: { id: String(payload.sub) } });
      if (!user || user.status !== "active") throw unauthenticated();
      const membership = await this.prisma.membership.findUnique({
        where: { tenantId_userId: { tenantId: user.tenantId, userId: user.id } },
      });
      const roles = membership?.roles ?? [];
      const permissions = permissionsForRoles(roles);
      const audience: Audience = roles.includes("customer_user") && roles.length === 1 ? "customer" : hasPermission(roles, "product.read_internal") ? "internal" : "customer";
      return {
        type: "user",
        tenantId: user.tenantId,
        userId: user.id,
        sessionId: session.id,
        roles,
        permissions,
        catalogIds: membership?.catalogIds ?? [],
        audience,
        customerGroupId: membership?.customerGroupId,
        email: user.email,
        displayName: user.displayName,
      };
    } catch (error) {
      if (error && typeof error === "object" && "status" in error) throw error;
      throw unauthenticated();
    }
  }
}

export function assertTenant(principal: Principal, tenantId: string) {
  if (principal.type !== "anonymous" && principal.tenantId !== tenantId) {
    throw forbidden();
  }
}

export function catalogAllowed(principal: Principal, catalogId: string) {
  if (!principal.catalogIds.length) return true;
  return principal.catalogIds.includes(catalogId);
}

export const ACCESS_VISIBILITY = ["public", "authenticated", "customer_group"] as const;
export type AccessVisibility = (typeof ACCESS_VISIBILITY)[number];

export function normalizeAccessVisibility(value: unknown, fallback: AccessVisibility = "public"): AccessVisibility {
  if (value === "public" || value === "authenticated" || value === "customer_group") return value;
  return fallback;
}

/** Effective published read access for catalog + product API visibility. */
export function canReadPublishedAccess(
  principal: Principal,
  catalogVisibility: string,
  productAccessVisibility: string = "public",
): boolean {
  const catalogAccess = normalizeAccessVisibility(catalogVisibility);
  const productAccess = normalizeAccessVisibility(productAccessVisibility);

  if (principal.type === "anonymous") {
    return catalogAccess === "public" && productAccess === "public";
  }

  if (catalogAccess === "customer_group" || productAccess === "customer_group") {
    if (principal.permissions.has("product.read_draft") || principal.permissions.has("product.update")) return true;
    return principal.permissions.has("catalog.read_customer");
  }

  if (catalogAccess === "authenticated" || productAccess === "authenticated") {
    return principal.type === "user" || principal.type === "token";
  }

  return true;
}

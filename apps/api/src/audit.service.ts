import { Injectable } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: {
    tenantId?: string | null;
    actorType: string;
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    before?: unknown;
    after?: unknown;
    requestId?: string;
  }) {
    await this.prisma.auditEvent.create({
      data: {
        tenantId: input.tenantId ?? undefined,
        actorType: input.actorType,
        actorId: input.actorId ?? undefined,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? undefined,
        before: input.before as object | undefined,
        after: input.after as object | undefined,
        requestId: input.requestId,
      },
    });
  }
}

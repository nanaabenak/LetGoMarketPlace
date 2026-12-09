import "server-only";
import { prisma } from "@/lib/db";

type AuditInput = {
  actorId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
};

/** Records a moderation/security-relevant action. Never throws. */
export async function recordAudit({
  actorId,
  action,
  targetType,
  targetId,
  metadata,
}: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actorId ?? null,
        action,
        targetType,
        targetId,
        metadata: metadata as object | undefined,
      },
    });
  } catch (error) {
    console.error("[audit] Failed to record action", action, error);
  }
}

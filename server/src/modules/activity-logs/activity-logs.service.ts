import { prisma, type Db } from "../../db/prisma.js";
import { parsePagination, pageResult } from "../../shared/pagination.js";

/** Record a real operational event. Pass the transaction client so the log commits atomically with the change. Never put passwords/JWTs in metadata. */
export async function logActivity(
  db: Db,
  p: { actorId?: string | null; action: string; entityType: string; entityId?: string; metadata?: Record<string, unknown> }
) {
  return db.activityLog.create({
    data: {
      actorId: p.actorId ?? null,
      action: p.action,
      entityType: p.entityType,
      entityId: p.entityId,
      metadata: p.metadata ? JSON.stringify(p.metadata) : undefined,
    },
  });
}

export async function listActivity(query: Record<string, unknown>) {
  const pg = parsePagination(query);
  const where = {
    ...(typeof query.action === "string" ? { action: query.action } : {}),
    ...(typeof query.entityType === "string" ? { entityType: query.entityType } : {}),
    ...(typeof query.actorId === "string" ? { actorId: query.actorId } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take, include: { actor: { select: { id: true, name: true, email: true } } } }),
    prisma.activityLog.count({ where }),
  ]);
  const items = rows.map((r) => ({ ...r, metadata: r.metadata ? JSON.parse(r.metadata) : null }));
  return pageResult(items, total, pg);
}

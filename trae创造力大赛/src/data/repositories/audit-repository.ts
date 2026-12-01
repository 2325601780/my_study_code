import type { AuditEvent } from "@/domain/schemas";
import { nowIso, newId } from "@/lib/id";
import type { ImpactDb } from "../db";

type AuditInput = Omit<AuditEvent, "id" | "timestamp" | "actor">;

/** 追加一条不可变审计事件。调用方需保证自身在事务内或允许独立写入。 */
export async function recordAudit(db: ImpactDb, event: AuditInput): Promise<void> {
  const full: AuditEvent = {
    ...event,
    id: newId(),
    timestamp: nowIso(),
    actor: "local-user"
  };
  await db.auditEvents.add(full);
}

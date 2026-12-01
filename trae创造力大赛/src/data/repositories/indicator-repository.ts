import type { Indicator } from "@/domain/schemas";
import { indicatorSchema } from "@/domain/schemas";
import { DomainError, isDomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";
import type { ImpactDb } from "../db";
import { recordAudit } from "./audit-repository";
import { parseEntity } from "./parse";
import { assertIndicatorInProject, assertProjectExists } from "./ref-integrity";

export type NewIndicatorInput = Omit<Indicator, "id" | "projectId" | "createdAt" | "updatedAt">;
export type IndicatorPatch = Partial<NewIndicatorInput>;

/** 每个项目最多 5 个指标（PRD：维护 1–5 个指标）。 */
const MAX_INDICATORS = 5;

export async function createIndicator(
  db: ImpactDb,
  projectId: string,
  input: NewIndicatorInput
): Promise<Indicator> {
  const ts = nowIso();
  const draft: Indicator = {
    ...input,
    id: newId(),
    projectId,
    createdAt: ts,
    updatedAt: ts
  };
  const indicator = parseEntity<Indicator>(indicatorSchema, draft, "指标");

  try {
    await db.transaction("rw", [db.projects, db.indicators, db.auditEvents], async () => {
      await assertProjectExists(db, projectId);
      const count = await db.indicators.where("projectId").equals(projectId).count();
      if (count >= MAX_INDICATORS) {
        throw new DomainError("指标数量已达上限", {
          indicators: `每个项目最多 ${MAX_INDICATORS} 个指标`
        });
      }
      await db.indicators.add(indicator);
      await recordAudit(db, {
        entityType: "project",
        entityId: projectId,
        action: "indicator.created",
        metadata: { indicatorId: indicator.id, name: indicator.name }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("指标保存失败，请重试");
  }
  return indicator;
}

export async function updateIndicator(
  db: ImpactDb,
  projectId: string,
  indicatorId: string,
  patch: IndicatorPatch
): Promise<Indicator> {
  let updated: Indicator | undefined;
  try {
    await db.transaction("rw", [db.projects, db.indicators, db.auditEvents], async () => {
      await assertProjectExists(db, projectId);
      const indicator = await assertIndicatorInProject(db, indicatorId, projectId);
      const merged = { ...indicator, ...patch, updatedAt: nowIso() };
      updated = parseEntity<Indicator>(indicatorSchema, merged, "指标");
      await db.indicators.put(updated);
      await recordAudit(db, {
        entityType: "project",
        entityId: projectId,
        action: "indicator.updated",
        metadata: { indicatorId }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("指标保存失败，请重试");
  }
  return updated as Indicator;
}

/** 删除指标：已被测量引用时禁止删除。 */
export async function removeIndicator(
  db: ImpactDb,
  projectId: string,
  indicatorId: string
): Promise<void> {
  try {
    await db.transaction(
      "rw",
      [db.projects, db.indicators, db.measurements, db.auditEvents],
      async () => {
        await assertProjectExists(db, projectId);
        await assertIndicatorInProject(db, indicatorId, projectId);
        const referenced = await db.measurements
          .where("indicatorId")
          .equals(indicatorId)
          .count();
        if (referenced > 0) {
          throw new DomainError("无法删除指标", {
            indicatorId: "该指标已有测量记录，请先删除相关测量"
          });
        }
        await db.indicators.delete(indicatorId);
        await recordAudit(db, {
          entityType: "project",
          entityId: projectId,
          action: "indicator.deleted",
          metadata: { indicatorId }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("删除指标失败，请重试");
  }
}

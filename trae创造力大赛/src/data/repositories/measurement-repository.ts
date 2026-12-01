import type { Measurement } from "@/domain/schemas";
import { measurementSchema } from "@/domain/schemas";
import { DomainError, isDomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";
import type { ImpactDb } from "../db";
import { recordAudit } from "./audit-repository";
import { parseEntity } from "./parse";
import {
  assertProjectExists,
  getActivityVersionIds,
  assertMeasurementRefs
} from "./ref-integrity";

export interface NewMeasurementInput {
  indicatorId: string;
  activityId: string;
  value: number;
  numerator?: number;
  denominator?: number;
  sampleSize?: number;
  methodNote: string;
  evidenceVersionIds: string[];
}

export type MeasurementPatch = Partial<
  Omit<NewMeasurementInput, "indicatorId" | "activityId">
>;

/** 取同一「指标+活动」的当前测量（revision 最大者）。 */
async function getCurrentMeasurement(
  db: ImpactDb,
  indicatorId: string,
  activityId: string
): Promise<Measurement | undefined> {
  const list = await db.measurements
    .where("[indicatorId+activityId+status]")
    .equals([indicatorId, activityId, "current"])
    .toArray();
  if (list.length === 0) {
    return undefined;
  }
  return list.reduce((best, cur) => (cur.revision > best.revision ? cur : best));
}

async function assertEvidenceVersionsInActivity(
  db: ImpactDb,
  activityId: string,
  versionIds: string[]
): Promise<void> {
  if (versionIds.length === 0) {
    return;
  }
  const valid = await getActivityVersionIds(db, activityId);
  for (const id of versionIds) {
    if (!valid.has(id)) {
      throw new DomainError("引用无效", {
        evidenceVersionIds: "测量引用的证据版本不属于当前活动"
      });
    }
  }
}

/** 创建测量：若该「指标+活动」已有 current，则旧版 superseded、新版递增 revision。 */
export async function createMeasurement(
  db: ImpactDb,
  projectId: string,
  input: NewMeasurementInput
): Promise<Measurement> {
  let created: Measurement | undefined;
  try {
    await db.transaction(
      "rw",
      [
        db.projects,
        db.indicators,
        db.activities,
        db.evidenceItems,
        db.evidenceVersions,
        db.measurements,
        db.auditEvents
      ],
      async () => {
        await assertProjectExists(db, projectId);
        await assertMeasurementRefs(db, input.indicatorId, input.activityId, projectId);
        await assertEvidenceVersionsInActivity(db, input.activityId, input.evidenceVersionIds);

        const existing = await getCurrentMeasurement(db, input.indicatorId, input.activityId);
        const revision = existing ? existing.revision + 1 : 1;
        const ts = nowIso();
        created = parseEntity<Measurement>(
          measurementSchema,
          {
            id: newId(),
            indicatorId: input.indicatorId,
            activityId: input.activityId,
            revision,
            status: "current",
            supersedesMeasurementId: existing?.id,
            value: input.value,
            numerator: input.numerator,
            denominator: input.denominator,
            sampleSize: input.sampleSize,
            methodNote: input.methodNote,
            evidenceVersionIds: input.evidenceVersionIds,
            createdAt: ts
          },
          "测量"
        );
        if (existing) {
          await db.measurements.update(existing.id, { status: "superseded" });
        }
        await db.measurements.add(created);
        await recordAudit(db, {
          entityType: "measurement",
          entityId: created.id,
          action: "measurement.created",
          metadata: { projectId, indicatorId: input.indicatorId, revision }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("测量保存失败，请重试");
  }
  return created as Measurement;
}

/**
 * 修改测量：活动为草稿时原地改；活动已完成时新建版本并 superseded 旧版（§6.1.1）。
 */
export async function updateMeasurement(
  db: ImpactDb,
  projectId: string,
  measurementId: string,
  patch: MeasurementPatch
): Promise<Measurement> {
  let result: Measurement | undefined;
  try {
    await db.transaction(
      "rw",
      [
        db.projects,
        db.indicators,
        db.activities,
        db.evidenceItems,
        db.evidenceVersions,
        db.measurements,
        db.auditEvents
      ],
      async () => {
        await assertProjectExists(db, projectId);
        const existing = await db.measurements.get(measurementId);
        if (!existing) {
          throw new DomainError("测量不存在", { measurementId: "测量不存在" });
        }
        const [, activity] = await assertMeasurementRefs(
          db,
          existing.indicatorId,
          existing.activityId,
          projectId
        );
        const nextEvidenceVersionIds = patch.evidenceVersionIds ?? existing.evidenceVersionIds;
        await assertEvidenceVersionsInActivity(db, existing.activityId, nextEvidenceVersionIds);

        if (activity.status === "draft") {
          // 草稿可直接改
          const merged = { ...existing, ...patch, evidenceVersionIds: nextEvidenceVersionIds };
          result = parseEntity<Measurement>(measurementSchema, merged, "测量");
          await db.measurements.put(result);
        } else {
          // 完成后修改须新版本
          const revision = existing.revision + 1;
          result = parseEntity<Measurement>(
            measurementSchema,
            {
              id: newId(),
              indicatorId: existing.indicatorId,
              activityId: existing.activityId,
              revision,
              status: "current",
              supersedesMeasurementId: existing.id,
              value: patch.value ?? existing.value,
              numerator: patch.numerator ?? existing.numerator,
              denominator: patch.denominator ?? existing.denominator,
              sampleSize: patch.sampleSize ?? existing.sampleSize,
              methodNote: patch.methodNote ?? existing.methodNote,
              evidenceVersionIds: nextEvidenceVersionIds,
              createdAt: nowIso()
            },
            "测量"
          );
          await db.measurements.update(existing.id, { status: "superseded" });
          await db.measurements.add(result);
        }
        await recordAudit(db, {
          entityType: "measurement",
          entityId: result.id,
          action: "measurement.updated",
          metadata: { projectId, revision: result.revision }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("测量保存失败，请重试");
  }
  return result as Measurement;
}

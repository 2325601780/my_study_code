import type { Activity } from "@/domain/schemas";
import { activitySchema } from "@/domain/schemas";
import { DomainError, isDomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";
import type { ImpactDb } from "../db";
import { recordAudit } from "./audit-repository";
import { parseEntity } from "./parse";
import { assertActivityInProject, assertProjectExists } from "./ref-integrity";

export type NewActivityInput = Omit<
  Activity,
  "id" | "projectId" | "status" | "createdAt" | "updatedAt"
>;

export type ActivityPatch = Partial<NewActivityInput>;

/** 创建草稿活动。 */
export async function createActivity(
  db: ImpactDb,
  projectId: string,
  input: NewActivityInput
): Promise<Activity> {
  const ts = nowIso();
  const draft: Activity = {
    ...input,
    id: newId(),
    projectId,
    status: "draft",
    createdAt: ts,
    updatedAt: ts
  };
  const activity = parseEntity<Activity>(activitySchema, draft, "活动");

  try {
    await db.transaction("rw", [db.projects, db.activities, db.auditEvents], async () => {
      await assertProjectExists(db, projectId);
      await db.activities.add(activity);
      await recordAudit(db, {
        entityType: "activity",
        entityId: activity.id,
        action: "activity.created",
        metadata: { projectId, title: activity.title }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("活动保存失败，请重试");
  }
  return activity;
}

/** 自动保存：合并字段并更新 updatedAt。已删除活动不可改。 */
export async function updateActivity(
  db: ImpactDb,
  projectId: string,
  activityId: string,
  patch: ActivityPatch
): Promise<Activity> {
  let updated: Activity | undefined;
  try {
    await db.transaction("rw", [db.projects, db.activities, db.auditEvents], async () => {
      await assertProjectExists(db, projectId);
      const activity = await assertActivityInProject(db, activityId, projectId);
      if (activity.status === "deleted") {
        throw new DomainError("活动已删除", { activityId: "已删除的活动不能修改" });
      }
      const merged = { ...activity, ...patch, updatedAt: nowIso() };
      updated = parseEntity<Activity>(activitySchema, merged, "活动");
      await db.activities.put(updated);
      await recordAudit(db, {
        entityType: "activity",
        entityId: activityId,
        action: "activity.updated",
        metadata: { projectId }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("活动保存失败，请重试");
  }
  return updated as Activity;
}

/** 完成活动：要求至少一条证据。 */
export async function completeActivity(
  db: ImpactDb,
  projectId: string,
  activityId: string
): Promise<Activity> {
  let updated: Activity | undefined;
  try {
    await db.transaction(
      "rw",
      [db.projects, db.activities, db.evidenceItems, db.auditEvents],
      async () => {
        await assertProjectExists(db, projectId);
        const activity = await assertActivityInProject(db, activityId, projectId);
        const evidenceCount = await db.evidenceItems
          .where("activityId")
          .equals(activityId)
          .count();
        if (evidenceCount === 0) {
          throw new DomainError("无法完成活动", {
            evidence: "至少记录一条证据才能完成活动"
          });
        }
        updated = parseEntity<Activity>(
          activitySchema,
          { ...activity, status: "complete", updatedAt: nowIso() },
          "活动"
        );
        await db.activities.put(updated);
        await recordAudit(db, {
          entityType: "activity",
          entityId: activityId,
          action: "activity.completed",
          metadata: { projectId }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("完成活动失败，请重试");
  }
  return updated as Activity;
}

/** 软删除活动。 */
export async function softDeleteActivity(
  db: ImpactDb,
  projectId: string,
  activityId: string
): Promise<void> {
  try {
    await db.transaction("rw", [db.projects, db.activities, db.auditEvents], async () => {
      await assertProjectExists(db, projectId);
      const activity = await assertActivityInProject(db, activityId, projectId);
      const updated = parseEntity<Activity>(
        activitySchema,
        { ...activity, status: "deleted", updatedAt: nowIso() },
        "活动"
      );
      await db.activities.put(updated);
      await recordAudit(db, {
        entityType: "activity",
        entityId: activityId,
        action: "activity.deleted",
        metadata: { projectId }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("删除活动失败，请重试");
  }
}

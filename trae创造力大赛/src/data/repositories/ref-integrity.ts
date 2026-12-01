import type { Activity, Claim, EvidenceItem, Indicator, Project } from "@/domain/schemas";
import { DomainError } from "@/domain/errors";
import type { ImpactDb } from "../db";

/**
 * 引用完整性校验：在事务内调用，失败抛 DomainError，Dexie 会回滚整个事务。
 * 校验通过时返回实体，避免调用方二次查询。
 */

export async function assertProjectExists(db: ImpactDb, projectId: string): Promise<Project> {
  const project = await db.projects.get(projectId);
  if (!project) {
    throw new DomainError("项目不存在", { projectId: "项目不存在或已被删除" });
  }
  return project;
}

export async function assertActivityInProject(
  db: ImpactDb,
  activityId: string,
  projectId: string
): Promise<Activity> {
  const activity = await db.activities.get(activityId);
  if (!activity || activity.projectId !== projectId) {
    throw new DomainError("活动不存在", { activityId: "活动不存在或不属于当前项目" });
  }
  return activity;
}

export async function assertIndicatorInProject(
  db: ImpactDb,
  indicatorId: string,
  projectId: string
): Promise<Indicator> {
  const indicator = await db.indicators.get(indicatorId);
  if (!indicator || indicator.projectId !== projectId) {
    throw new DomainError("指标不存在", { indicatorId: "指标不存在或不属于当前项目" });
  }
  return indicator;
}

export async function assertEvidenceInActivity(
  db: ImpactDb,
  evidenceId: string,
  activityId: string
): Promise<EvidenceItem> {
  const item = await db.evidenceItems.get(evidenceId);
  if (!item || item.activityId !== activityId) {
    throw new DomainError("证据不存在", { evidenceId: "证据不存在或不属于当前活动" });
  }
  return item;
}

export async function assertClaimInProject(
  db: ImpactDb,
  claimId: string,
  projectId: string,
  activityIds: Set<string>
): Promise<Claim> {
  const claim = await db.claims.get(claimId);
  if (!claim || !activityIds.has(claim.activityId)) {
    throw new DomainError("结论不存在", { claimId: "结论不存在或不属于当前项目" });
  }
  return claim;
}

/** 校验测量引用的指标与活动同属一个项目，返回 [indicator, activity]。 */
export async function assertMeasurementRefs(
  db: ImpactDb,
  indicatorId: string,
  activityId: string,
  projectId: string
): Promise<[Indicator, Activity]> {
  const indicator = await assertIndicatorInProject(db, indicatorId, projectId);
  const activity = await assertActivityInProject(db, activityId, projectId);
  return [indicator, activity];
}

/** 取项目下全部活动 id 集合（用于校验结论归属）。 */
export async function getProjectActivityIds(db: ImpactDb, projectId: string): Promise<Set<string>> {
  const activities = await db.activities.where("projectId").equals(projectId).toArray();
  return new Set(activities.map((a) => a.id));
}

/** 取活动下全部证据版本 id 集合（用于校验结论引用归属）。 */
export async function getActivityVersionIds(
  db: ImpactDb,
  activityId: string
): Promise<Set<string>> {
  const items = await db.evidenceItems.where("activityId").equals(activityId).toArray();
  const ids = new Set<string>();
  for (const item of items) {
    ids.add(item.currentVersionId);
    const versions = await db.evidenceVersions.where("evidenceId").equals(item.id).toArray();
    for (const v of versions) {
      ids.add(v.id);
    }
  }
  return ids;
}

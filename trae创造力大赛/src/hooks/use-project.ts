import { useLiveQuery } from "dexie-react-hooks";
import type { ImpactDb } from "@/data/db";
import {
  buildProjectViewModel,
  type ProjectViewModel
} from "@/data/project-view-model";

/**
 * 响应式读取真实库中单个项目的全部聚合数据并推导视图模型。
 * - undefined：首次加载中（页面显示加载态，禁止占位兜底）
 * - null：项目不存在（404）
 * - ProjectViewModel：已就绪
 */
export function useProject(
  projectId: string | undefined,
  db: ImpactDb
): ProjectViewModel | null | undefined {
  return useLiveQuery<ProjectViewModel | null | undefined>(async () => {
    if (!projectId) {
      return null;
    }
    const project = await db.projects.get(projectId);
    if (!project) {
      return null;
    }
    const [indicators, allActivities] = await Promise.all([
      db.indicators.where("projectId").equals(projectId).toArray(),
      db.activities.where("projectId").equals(projectId).toArray()
    ]);
    const activities = allActivities.filter((a) => a.status !== "deleted");
    const activityIds = activities.map((a) => a.id);

    const [evidenceItems, measurements, claims, allConsents] = await Promise.all([
      activityIds.length
        ? db.evidenceItems.where("activityId").anyOf(activityIds).toArray()
        : Promise.resolve([]),
      activityIds.length
        ? db.measurements.where("activityId").anyOf(activityIds).toArray()
        : Promise.resolve([]),
      activityIds.length
        ? db.claims.where("activityId").anyOf(activityIds).toArray()
        : Promise.resolve([]),
      db.consentRecords.toArray()
    ]);

    const evidenceIds = evidenceItems.map((e) => e.id);
    const evidenceVersions = evidenceIds.length
      ? await db.evidenceVersions.where("evidenceId").anyOf(evidenceIds).toArray()
      : [];
    const versionIds = new Set(evidenceVersions.map((v) => v.id));
    const consents = allConsents.filter(
      (c) => c.subjectRefId === projectId || versionIds.has(c.subjectRefId)
    );

    return buildProjectViewModel({
      project,
      indicators,
      activities,
      evidenceItems,
      evidenceVersions,
      measurements,
      consents,
      claims
    });
  }, [projectId, db]);
}

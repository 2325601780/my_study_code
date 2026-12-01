/**
 * Dexie schema v1 的 stores（主键与索引）定义。
 * 索引约定以 docs/DEVELOPMENT_DESIGN.md 5.3 为准；迁移按版本顺序追加，禁止修改已发布迁移。
 */
export const v1Stores = {
  projects: "id, status, updatedAt",
  indicators: "id, projectId, [projectId+level]",
  activities: "id, projectId, [projectId+date], status",
  evidenceItems: "id, activityId",
  evidenceVersions: "id, evidenceId, [evidenceId+version], contentHash",
  measurements: "id, indicatorId, activityId, [indicatorId+activityId+status], supersedesMeasurementId",
  consentRecords: "id, [subjectRefType+subjectRefId], scope, status",
  claims: "id, activityId, [activityId+reviewState], revision",
  reports: "id, projectId, [projectId+audience+version], generatedAt",
  auditEvents: "id, [entityType+entityId], timestamp",
  mediaAssets: "id, sha256"
} as const;

import type { Activity, Indicator, Measurement } from "./schemas";
import type { MetricResult, UUID } from "./types";

/** 同一活动存在多个 current 版本时，取 revision 更大者；相同则取创建时间更晚者 */
function isNewer(candidate: Measurement, current: Measurement): boolean {
  if (candidate.revision !== current.revision) {
    return candidate.revision > current.revision;
  }
  return candidate.createdAt > current.createdAt;
}

/**
 * 计算单个指标的聚合结果。
 * 只使用 complete 且未删除活动上、status 为 current 的最新测量版本。
 */
export function calculateMetric(
  indicator: Indicator,
  measurements: Measurement[],
  activities: Activity[]
): MetricResult {
  const activitiesById = new Map<UUID, Activity>(
    activities
      .filter((activity) => activity.projectId === indicator.projectId)
      .map((activity) => [activity.id, activity])
  );

  const latestByActivity = new Map<UUID, Measurement>();

  for (const measurement of measurements) {
    if (measurement.indicatorId !== indicator.id || measurement.status !== "current") {
      continue;
    }
    const activity = activitiesById.get(measurement.activityId);
    if (!activity || activity.status !== "complete") {
      continue;
    }
    const current = latestByActivity.get(measurement.activityId);
    if (!current || isNewer(measurement, current)) {
      latestByActivity.set(measurement.activityId, measurement);
    }
  }

  const selected = [...latestByActivity.values()].sort((a, b) => {
    const dateA = activitiesById.get(a.activityId)?.date ?? "";
    const dateB = activitiesById.get(b.activityId)?.date ?? "";
    if (dateA !== dateB) {
      return dateA < dateB ? -1 : 1;
    }
    if (a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? -1 : 1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const sourceActivityIds = selected.map((measurement) => measurement.activityId);
  const sourceMeasurementIds = selected.map((measurement) => measurement.id);

  if (selected.length === 0) {
    return {
      indicatorId: indicator.id,
      sourceActivityIds,
      sourceMeasurementIds,
      missingEvidence: true
    };
  }

  let actualValue: number | undefined;
  let numerator: number | undefined;
  let denominator: number | undefined;
  let sampleSize: number | undefined;

  if (indicator.aggregation === "cumulative") {
    actualValue = selected.reduce((sum, measurement) => sum + measurement.value, 0);
  } else if (indicator.aggregation === "latest") {
    const latest = selected[selected.length - 1];
    actualValue = latest.value;
    numerator = latest.numerator;
    denominator = latest.denominator;
    sampleSize = latest.sampleSize;
  } else {
    numerator = selected.reduce((sum, measurement) => sum + (measurement.numerator ?? 0), 0);
    denominator = selected.reduce((sum, measurement) => sum + (measurement.denominator ?? 0), 0);
    if (selected.some((measurement) => measurement.sampleSize !== undefined)) {
      sampleSize = selected.reduce((sum, measurement) => sum + (measurement.sampleSize ?? 0), 0);
    }
    actualValue = denominator > 0 ? numerator / denominator : undefined;
  }

  if (actualValue !== undefined && !Number.isFinite(actualValue)) {
    actualValue = undefined;
  }

  const completionRate =
    actualValue !== undefined && indicator.targetValue !== 0
      ? actualValue / indicator.targetValue
      : undefined;

  return {
    indicatorId: indicator.id,
    actualValue,
    completionRate,
    numerator,
    denominator,
    sampleSize,
    sourceActivityIds,
    sourceMeasurementIds,
    missingEvidence: false
  };
}

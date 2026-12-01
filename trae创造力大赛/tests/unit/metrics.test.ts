import { describe, expect, it } from "vitest";
import { calculateMetric } from "../../src/domain/metrics";
import type { Activity, Indicator, Measurement } from "../../src/domain/schemas";

const PROJECT_ID = "project-1";
const INDICATOR_ID = "indicator-1";

function makeIndicator(overrides: Partial<Indicator> = {}): Indicator {
  return {
    id: INDICATOR_ID,
    projectId: PROJECT_ID,
    name: "服务人次",
    level: "output",
    aggregation: "cumulative",
    unit: "人",
    targetValue: 100,
    required: true,
    methodNote: "签到表统计",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides
  };
}

function makeActivity(id: string, date: string, overrides: Partial<Activity> = {}): Activity {
  return {
    id,
    projectId: PROJECT_ID,
    title: "活动 " + id,
    date,
    description: "",
    participantCount: 10,
    volunteerCount: 2,
    volunteerHours: 4,
    beneficiaryCount: 8,
    status: "complete",
    createdAt: date,
    updatedAt: date,
    ...overrides
  };
}

function makeMeasurement(
  id: string,
  activityId: string,
  value: number,
  overrides: Partial<Measurement> = {}
): Measurement {
  return {
    id,
    indicatorId: INDICATOR_ID,
    activityId,
    revision: 1,
    status: "current",
    value,
    methodNote: "签到表统计",
    evidenceVersionIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides
  };
}

describe("calculateMetric", () => {
  it("cumulative 汇总全部已完成活动的当前测量", () => {
    const activities = [
      makeActivity("a1", "2026-01-10T00:00:00.000Z"),
      makeActivity("a2", "2026-02-10T00:00:00.000Z"),
      makeActivity("a3", "2026-03-10T00:00:00.000Z")
    ];
    const measurements = [
      makeMeasurement("m1", "a1", 10),
      makeMeasurement("m2", "a2", 20),
      makeMeasurement("m3", "a3", 30)
    ];

    const result = calculateMetric(makeIndicator(), measurements, activities);

    expect(result.actualValue).toBe(60);
    expect(result.completionRate).toBeCloseTo(0.6);
    expect(result.missingEvidence).toBe(false);
    expect(result.sourceActivityIds).toEqual(["a1", "a2", "a3"]);
    expect(new Set(result.sourceMeasurementIds).size).toBe(3);
  });

  it("latest 按活动日期而不是创建时间取最新值", () => {
    const activities = [
      makeActivity("a1", "2026-01-10T00:00:00.000Z"),
      makeActivity("a2", "2026-03-10T00:00:00.000Z"),
      makeActivity("a3", "2026-02-10T00:00:00.000Z")
    ];
    const measurements = [
      makeMeasurement("m1", "a1", 5, { createdAt: "2026-03-20T00:00:00.000Z" }),
      makeMeasurement("m2", "a2", 7, { createdAt: "2026-01-05T00:00:00.000Z" }),
      makeMeasurement("m3", "a3", 6, { createdAt: "2026-02-20T00:00:00.000Z" })
    ];

    const result = calculateMetric(
      makeIndicator({ aggregation: "latest", targetValue: 10 }),
      measurements,
      activities
    );

    expect(result.actualValue).toBe(7);
    expect(result.completionRate).toBeCloseTo(0.7);
    expect(result.sourceActivityIds).toEqual(["a1", "a3", "a2"]);
  });

  it("ratio 先汇总分子分母再计算，并给出样本量", () => {
    const activities = [
      makeActivity("a1", "2026-01-10T00:00:00.000Z"),
      makeActivity("a2", "2026-02-10T00:00:00.000Z")
    ];
    const measurements = [
      makeMeasurement("m1", "a1", 0.8, { numerator: 8, denominator: 10, sampleSize: 10 }),
      makeMeasurement("m2", "a2", 0.8, { numerator: 12, denominator: 15, sampleSize: 15 })
    ];

    const result = calculateMetric(
      makeIndicator({ aggregation: "ratio", targetValue: 1 }),
      measurements,
      activities
    );

    expect(result.numerator).toBe(20);
    expect(result.denominator).toBe(25);
    expect(result.sampleSize).toBe(25);
    expect(result.actualValue).toBeCloseTo(0.8);
    expect(result.completionRate).toBeCloseTo(0.8);
  });

  it("ratio 分母为 0 时返回 undefined，不产生 NaN 或 Infinity", () => {
    const activity = makeActivity("a1", "2026-01-10T00:00:00.000Z");
    const measurement = makeMeasurement("m1", "a1", 0, {
      numerator: 0,
      denominator: 0,
      sampleSize: 0
    });

    const result = calculateMetric(
      makeIndicator({ aggregation: "ratio" }),
      [measurement],
      [activity]
    );

    expect(result.actualValue).toBeUndefined();
    expect(result.completionRate).toBeUndefined();
    expect(result.missingEvidence).toBe(false);
    expect(Number.isNaN(result.actualValue as number)).toBe(false);
  });

  it("目标值为 0 时完成率为空", () => {
    const activity = makeActivity("a1", "2026-01-10T00:00:00.000Z");
    const result = calculateMetric(
      makeIndicator({ targetValue: 0 }),
      [makeMeasurement("m1", "a1", 30)],
      [activity]
    );

    expect(result.actualValue).toBe(30);
    expect(result.completionRate).toBeUndefined();
  });

  it("没有可用测量时标记 missingEvidence", () => {
    const activity = makeActivity("a1", "2026-01-10T00:00:00.000Z");

    const result = calculateMetric(makeIndicator(), [], [activity]);

    expect(result.actualValue).toBeUndefined();
    expect(result.completionRate).toBeUndefined();
    expect(result.missingEvidence).toBe(true);
    expect(result.sourceActivityIds).toEqual([]);
  });

  it("排除草稿、软删除与其他项目的活动", () => {
    const activities = [
      makeActivity("draft", "2026-01-10T00:00:00.000Z", { status: "draft" }),
      makeActivity("deleted", "2026-02-10T00:00:00.000Z", { status: "deleted" }),
      makeActivity("other", "2026-03-10T00:00:00.000Z", { projectId: "project-2" }),
      makeActivity("complete", "2026-04-10T00:00:00.000Z")
    ];
    const measurements = [
      makeMeasurement("m-draft", "draft", 50),
      makeMeasurement("m-deleted", "deleted", 40),
      makeMeasurement("m-other", "other", 30),
      makeMeasurement("m-complete", "complete", 10)
    ];

    const result = calculateMetric(makeIndicator(), measurements, activities);

    expect(result.actualValue).toBe(10);
    expect(result.sourceActivityIds).toEqual(["complete"]);
  });

  it("只使用 current 版本，忽略 superseded 与旧 revision", () => {
    const activity = makeActivity("a1", "2026-01-10T00:00:00.000Z");
    const measurements = [
      makeMeasurement("m-old", "a1", 5, { status: "superseded" }),
      makeMeasurement("m-r1", "a1", 8, { revision: 1 }),
      makeMeasurement("m-r2", "a1", 12, { revision: 2 })
    ];

    const result = calculateMetric(makeIndicator(), measurements, [activity]);

    expect(result.actualValue).toBe(12);
    expect(result.sourceMeasurementIds).toEqual(["m-r2"]);
  });
});

import { describe, it, expect } from "vitest";
import { createImpactDb, type ImpactDb } from "@/data/db";
import { seedDemo } from "@/data/demo/seed";
import { buildDemoViewModel, type DemoRawData } from "@/data/demo/demo-view-model";
import { demoGaps } from "@/data/demo/demo-data";

async function readRaw(db: ImpactDb): Promise<DemoRawData> {
  const [project, indicators, activities, evidenceItems, evidenceVersions, measurements, consents, claims] =
    await Promise.all([
      db.projects.toCollection().first(),
      db.indicators.toArray(),
      db.activities.toArray(),
      db.evidenceItems.toArray(),
      db.evidenceVersions.toArray(),
      db.measurements.toArray(),
      db.consentRecords.toArray(),
      db.claims.toArray()
    ]);
  if (!project) {
    throw new Error("demo project missing");
  }
  return { project, indicators, activities, evidenceItems, evidenceVersions, measurements, consents, claims };
}

describe("demo seed", () => {
  it("writes all synthetic entities and is idempotent", async () => {
    const db = createImpactDb("test-demo-seed");
    await seedDemo(db);

    const [projects, indicators, activities, evidenceItems, evidenceVersions, measurements, consents, claims] =
      await Promise.all([
        db.projects.count(),
        db.indicators.count(),
        db.activities.count(),
        db.evidenceItems.count(),
        db.evidenceVersions.count(),
        db.measurements.count(),
        db.consentRecords.count(),
        db.claims.count()
      ]);

    expect({ projects, indicators, activities, evidenceItems, evidenceVersions, measurements, consents, claims }).toEqual({
      projects: 1,
      indicators: 4,
      activities: 3,
      evidenceItems: 5,
      evidenceVersions: 5,
      measurements: 7,
      consents: 8,
      claims: 5
    });

    // 再次 seed 不应重复写入
    await seedDemo(db);
    expect(await db.claims.count()).toBe(5);
    expect(await db.projects.count()).toBe(1);
  });
});

describe("demo view model derivation", () => {
  it("computes metrics and applies report filtering rules", async () => {
    const db = createImpactDb("test-demo-vm");
    await seedDemo(db);
    const vm = buildDemoViewModel(await readRaw(db), demoGaps);

    // 指标：累计求和与比例
    const served = vm.metricViews.find((m) => m.indicator.unit === "人" && m.indicator.aggregation === "cumulative");
    expect(served?.actualText).toBe("12 人");

    const ratio = vm.metricViews.find((m) => m.indicator.aggregation === "ratio" && !m.missingEvidence);
    expect(ratio?.result.actualValue).toBe(0.8);
    expect(ratio?.result.numerator).toBe(8);
    expect(ratio?.result.denominator).toBe(10);

    // 缺少测量的指标
    expect(vm.readiness.missingEvidenceIndicatorCount).toBe(1);

    // 审核状态推导：C1/C2/C3 已确认，C4 待确认，C5 高风险，gap 待补证
    expect(vm.readiness.confirmedCount).toBe(3);
    expect(vm.readiness.pendingCount).toBe(1);
    expect(vm.readiness.highRiskCount).toBe(1);
    expect(vm.readiness.needEvidenceCount).toBe(1);

    // 公开报告：只含已确认 + 非高风险 + 已公开授权 → C1、C2
    expect(vm.publicReport.included).toHaveLength(2);
    // 内部报告：含已确认 + 非高风险 + 已内部授权 → C1、C2、C3（C3 仅内部授权）
    expect(vm.internalReport.included).toHaveLength(3);

    // C3 仅内部授权：进入内部报告但不进入公开报告
    const internalOnly = vm.internalReport.included.find((c) => c.kind === "feedback");
    expect(internalOnly).toBeTruthy();
    expect(vm.publicReport.included.some((c) => c.id === internalOnly?.id)).toBe(false);

    // 高风险结论 C5 不进入任何报告
    const highRisk = vm.claimViews.find((c) => c.status === "high-risk");
    expect(highRisk).toBeTruthy();
    expect(vm.publicReport.included.some((c) => c.id === highRisk?.id)).toBe(false);
    expect(vm.internalReport.included.some((c) => c.id === highRisk?.id)).toBe(false);
  });
});

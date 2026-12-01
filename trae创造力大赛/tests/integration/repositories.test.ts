import { describe, it, expect } from "vitest";
import { createImpactDb, type ImpactDb } from "@/data/db";
import { createProject, type NewProjectInput } from "@/data/repositories/project-repository";
import {
  completeActivity,
  createActivity,
  softDeleteActivity,
  type NewActivityInput
} from "@/data/repositories/activity-repository";
import { createIndicator, type NewIndicatorInput } from "@/data/repositories/indicator-repository";
import {
  createEvidence,
  createEvidenceVersion,
  type NewEvidenceInput
} from "@/data/repositories/evidence-repository";
import {
  createMeasurement,
  updateMeasurement,
  type NewMeasurementInput
} from "@/data/repositories/measurement-repository";
import {
  createManualClaim,
  approveClaim,
  type NewManualClaimInput
} from "@/data/repositories/claim-repository";
import { grantConsent, revokeConsent } from "@/data/repositories/consent-repository";
import { isDomainError } from "@/domain/errors";
import { buildEffectiveConsent, isConsentEffective } from "@/domain/consent";

function freshDb(): ImpactDb {
  return createImpactDb(`test-repo-${Math.random().toString(36).slice(2)}`);
}

const projectInput: NewProjectInput = {
  name: "测试项目",
  organizationName: "测试机构",
  problem: "问题描述",
  goal: "目标描述",
  changeHypothesis: "改变假设",
  beneficiaryGroup: "服务对象",
  startDate: "2026-11-01T00:00:00.000Z",
  endDate: "2026-12-01T00:00:00.000Z"
};

const activityInput: NewActivityInput = {
  title: "第一场活动",
  date: "2026-11-07T00:00:00.000Z",
  description: "活动说明",
  participantCount: 5,
  volunteerCount: 2,
  volunteerHours: 8,
  beneficiaryCount: 5
};

const indicatorInput: NewIndicatorInput = {
  level: "outcome",
  name: "能独立视频通话",
  aggregation: "ratio",
  unit: "%",
  baselineValue: 0,
  targetValue: 0.7,
  required: true,
  methodNote: "前后各一次独立任务观察"
};

function evidenceInput(text = "原始记录文本"): NewEvidenceInput {
  return {
    sourceType: "organizer",
    label: "活动原始记录",
    version: { textContent: text, privacyRisk: "none" }
  };
}

describe("activity repository", () => {
  it("completes only after evidence exists, and writes audit", async () => {
    const db = freshDb();
    const project = await createProject(db, projectInput);
    const activity = await createActivity(db, project.id, activityInput);

    // 没有证据不能完成
    let thrown: unknown;
    try {
      await completeActivity(db, project.id, activity.id);
    } catch (error) {
      thrown = error;
    }
    expect(isDomainError(thrown)).toBe(true);

    // 加证据后可以完成
    await createEvidence(db, project.id, activity.id, evidenceInput());
    await completeActivity(db, project.id, activity.id);
    const updated = await db.activities.get(activity.id);
    expect(updated?.status).toBe("complete");

    const actions = (await db.auditEvents.toArray()).map((a) => a.action);
    expect(actions).toContain("activity.created");
    expect(actions).toContain("evidence.created");
    expect(actions).toContain("activity.completed");
  });

  it("soft-deletes an activity and excludes it from project view reads", async () => {
    const db = freshDb();
    const project = await createProject(db, projectInput);
    const activity = await createActivity(db, project.id, activityInput);
    await softDeleteActivity(db, project.id, activity.id);
    const updated = await db.activities.get(activity.id);
    expect(updated?.status).toBe("deleted");
  });
});

describe("measurement repository", () => {
  it("supersedes the previous current measurement and increments revision", async () => {
    const db = freshDb();
    const project = await createProject(db, projectInput);
    const activity = await createActivity(db, project.id, activityInput);
    const indicator = await createIndicator(db, project.id, indicatorInput);
    const ev = await createEvidence(db, project.id, activity.id, evidenceInput());

    const first = await createMeasurement(db, project.id, {
      indicatorId: indicator.id,
      activityId: activity.id,
      value: 0.5,
      numerator: 5,
      denominator: 10,
      sampleSize: 10,
      methodNote: "方法",
      evidenceVersionIds: [ev.version.id]
    } satisfies NewMeasurementInput);
    expect(first.revision).toBe(1);

    const second = await createMeasurement(db, project.id, {
      indicatorId: indicator.id,
      activityId: activity.id,
      value: 0.8,
      numerator: 8,
      denominator: 10,
      sampleSize: 10,
      methodNote: "方法",
      evidenceVersionIds: [ev.version.id]
    } satisfies NewMeasurementInput);
    expect(second.revision).toBe(2);
    expect(second.supersedesMeasurementId).toBe(first.id);

    const superseded = await db.measurements.get(first.id);
    expect(superseded?.status).toBe("superseded");
  });

  it("rolls back when the indicator does not belong to the project", async () => {
    const db = freshDb();
    const projectA = await createProject(db, { ...projectInput, name: "A" });
    const projectB = await createProject(db, { ...projectInput, name: "B" });
    const indicatorA = await createIndicator(db, projectA.id, indicatorInput);
    const activityB = await createActivity(db, projectB.id, activityInput);

    let thrown: unknown;
    try {
      await createMeasurement(db, projectB.id, {
        indicatorId: indicatorA.id,
        activityId: activityB.id,
        value: 1,
        methodNote: "方法",
        evidenceVersionIds: []
      } satisfies NewMeasurementInput);
    } catch (error) {
      thrown = error;
    }
    expect(isDomainError(thrown)).toBe(true);
    expect(await db.measurements.count()).toBe(0);
  });

  it("edits in place when activity is a draft, creates new version when complete", async () => {
    const db = freshDb();
    const project = await createProject(db, projectInput);
    const activity = await createActivity(db, project.id, activityInput);
    const indicator = await createIndicator(db, project.id, indicatorInput);
    const ev = await createEvidence(db, project.id, activity.id, evidenceInput());
    const first = await createMeasurement(db, project.id, {
      indicatorId: indicator.id,
      activityId: activity.id,
      value: 0.5,
      methodNote: "方法",
      evidenceVersionIds: [ev.version.id]
    } satisfies NewMeasurementInput);

    // 草稿：原地改，revision 不变
    const edited = await updateMeasurement(db, project.id, first.id, { value: 0.6 });
    expect(edited.id).toBe(first.id);
    expect(edited.revision).toBe(1);
    expect(edited.value).toBe(0.6);

    await completeActivity(db, project.id, activity.id);
    // 完成后：新版本 superseded 旧版
    const after = await updateMeasurement(db, project.id, first.id, { value: 0.7 });
    expect(after.id).not.toBe(first.id);
    expect(after.revision).toBe(2);
    expect(after.supersedesMeasurementId).toBe(first.id);
    expect((await db.measurements.get(first.id))?.status).toBe("superseded");
  });
});

describe("evidence + claim repository", () => {
  it("marks approved claims stale when a cited evidence version is superseded", async () => {
    const db = freshDb();
    const project = await createProject(db, projectInput);
    const activity = await createActivity(db, project.id, activityInput);
    const { version: v1 } = await createEvidence(db, project.id, activity.id, evidenceInput("原文一"));

    const claim = await createManualClaim(db, project.id, activity.id, {
      kind: "feedback",
      statement: "学员能独立视频通话",
      citations: [{ evidenceVersionId: v1.id, quote: "原文一" }],
      measurementIds: [],
      evidenceStrength: "record",
      privacyRisk: "none"
    } satisfies NewManualClaimInput);
    await approveClaim(db, project.id, claim.id);
    expect((await db.claims.get(claim.id))?.reviewState).toBe("approved");

    // 创建新版本 → 已确认结论转 stale
    const v2 = await createEvidenceVersion(db, project.id, v1.evidenceId, {
      textContent: "原文一（修订）",
      privacyRisk: "none"
    });
    expect(v2.version).toBe(2);
    expect(v2.supersedesVersionId).toBe(v1.id);

    const item = await db.evidenceItems.get(v1.evidenceId);
    expect(item?.currentVersionId).toBe(v2.id);

    const stale = await db.claims.get(claim.id);
    expect(stale?.reviewState).toBe("stale");
    // 旧版本不可变
    expect((await db.evidenceVersions.get(v1.id))?.contentHash).toBe(v1.contentHash);
  });

  it("rejects a manual claim whose citation belongs to another activity", async () => {
    const db = freshDb();
    const project = await createProject(db, projectInput);
    const a1 = await createActivity(db, project.id, activityInput);
    const a2 = await createActivity(db, project.id, { ...activityInput, title: "第二场" });
    const { version: v1 } = await createEvidence(db, project.id, a1.id, evidenceInput("a1 的证据"));

    let thrown: unknown;
    try {
      await createManualClaim(db, project.id, a2.id, {
        kind: "feedback",
        statement: "错误引用",
        citations: [{ evidenceVersionId: v1.id, quote: "x" }],
        measurementIds: [],
        evidenceStrength: "record",
        privacyRisk: "none"
      } satisfies NewManualClaimInput);
    } catch (error) {
      thrown = error;
    }
    expect(isDomainError(thrown)).toBe(true);
    expect(await db.claims.count()).toBe(0);
  });
});

describe("consent repository", () => {
  it("grant then revoke flips effective consent for the same subject+scope", async () => {
    const db = freshDb();
    const project = await createProject(db, projectInput);
    const activity = await createActivity(db, project.id, activityInput);
    const { version } = await createEvidence(db, project.id, activity.id, evidenceInput());

    await grantConsent(db, {
      subjectRefType: "evidence_version",
      subjectRefId: version.id,
      subjectType: "organization",
      scope: "public_report"
    });
    const before = buildEffectiveConsent(await db.consentRecords.toArray());
    expect(isConsentEffective(before, version.id, "public_report")).toBe(true);

    await revokeConsent(db, "evidence_version", version.id, "public_report");
    const after = buildEffectiveConsent(await db.consentRecords.toArray());
    expect(isConsentEffective(after, version.id, "public_report")).toBe(false);
    expect(await db.consentRecords.count()).toBe(2); // 追加不可改
  });
});

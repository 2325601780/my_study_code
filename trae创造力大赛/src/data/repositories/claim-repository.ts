import type { Claim } from "@/domain/schemas";
import { claimSchema } from "@/domain/schemas";
import { DomainError, isDomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";
import type { ImpactDb } from "../db";
import { recordAudit } from "./audit-repository";
import { parseEntity } from "./parse";
import {
  assertProjectExists,
  getActivityVersionIds,
  getProjectActivityIds
} from "./ref-integrity";

export interface NewManualClaimInput {
  kind: Claim["kind"];
  statement: string;
  citations: { evidenceVersionId: string; quote: string }[];
  measurementIds: string[];
  evidenceStrength: Claim["evidenceStrength"];
  privacyRisk: Claim["privacyRisk"];
}

/**
 * 人工录入结论：校验引用证据版本属于该活动、测量属于该项目。
 * source = "manual"。
 */
export async function createManualClaim(
  db: ImpactDb,
  projectId: string,
  activityId: string,
  input: NewManualClaimInput
): Promise<Claim> {
  const ts = nowIso();
  const draft: Claim = {
    id: newId(),
    activityId,
    revision: 1,
    kind: input.kind,
    statement: input.statement,
    citations: input.citations,
    measurementIds: input.measurementIds,
    evidenceStrength: input.evidenceStrength,
    privacyRisk: input.privacyRisk,
    reviewState: "pending",
    source: "manual",
    createdAt: ts
  };
  const claim = parseEntity<Claim>(claimSchema, draft, "结论");

  try {
    await db.transaction(
      "rw",
      [
        db.projects,
        db.activities,
        db.evidenceItems,
        db.evidenceVersions,
        db.measurements,
        db.claims,
        db.auditEvents
      ],
      async () => {
        await assertProjectExists(db, projectId);
        const activityIds = await getProjectActivityIds(db, projectId);
        if (!activityIds.has(activityId)) {
          throw new DomainError("活动不存在", { activityId: "活动不属于当前项目" });
        }
        const validVersionIds = await getActivityVersionIds(db, activityId);
        for (const citation of claim.citations) {
          if (!validVersionIds.has(citation.evidenceVersionId)) {
            throw new DomainError("引用无效", {
              citations: "引用的证据版本不属于当前活动"
            });
          }
        }
        const projectMeasurements = await db.measurements
          .where("activityId")
          .anyOf([...activityIds])
          .toArray();
        const validMeasurementIds = new Set(projectMeasurements.map((m) => m.id));
        for (const mid of claim.measurementIds) {
          if (!validMeasurementIds.has(mid)) {
            throw new DomainError("测量无效", {
              measurementIds: "关联的测量不属于当前项目"
            });
          }
        }
        await db.claims.add(claim);
        await recordAudit(db, {
          entityType: "claim",
          entityId: claim.id,
          action: "claim.created",
          metadata: { projectId, activityId, source: "manual" }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("结论保存失败，请重试");
  }
  return claim;
}

/** 确认结论：无引用不能确认（F-05）。 */
export async function approveClaim(
  db: ImpactDb,
  projectId: string,
  claimId: string
): Promise<Claim> {
  let updated: Claim | undefined;
  try {
    await db.transaction("rw", [db.projects, db.activities, db.claims, db.auditEvents], async () => {
      await assertProjectExists(db, projectId);
      const activityIds = await getProjectActivityIds(db, projectId);
      const claim = await db.claims.get(claimId);
      if (!claim || !activityIds.has(claim.activityId)) {
        throw new DomainError("结论不存在", { claimId: "结论不属于当前项目" });
      }
      if (claim.citations.length === 0) {
        throw new DomainError("无法确认", { citations: "没有证据引用的结论不能确认" });
      }
      updated = { ...claim, reviewState: "approved", reviewedAt: nowIso() };
      await db.claims.put(updated);
      await recordAudit(db, {
        entityType: "claim",
        entityId: claimId,
        action: "claim.approved",
        metadata: { projectId }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("确认结论失败，请重试");
  }
  return updated as Claim;
}

/** 拒绝结论。 */
export async function rejectClaim(
  db: ImpactDb,
  projectId: string,
  claimId: string
): Promise<Claim> {
  let updated: Claim | undefined;
  try {
    await db.transaction("rw", [db.projects, db.activities, db.claims, db.auditEvents], async () => {
      await assertProjectExists(db, projectId);
      const activityIds = await getProjectActivityIds(db, projectId);
      const claim = await db.claims.get(claimId);
      if (!claim || !activityIds.has(claim.activityId)) {
        throw new DomainError("结论不存在", { claimId: "结论不属于当前项目" });
      }
      updated = { ...claim, reviewState: "rejected", reviewedAt: nowIso() };
      await db.claims.put(updated);
      await recordAudit(db, {
        entityType: "claim",
        entityId: claimId,
        action: "claim.rejected",
        metadata: { projectId }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("拒绝结论失败，请重试");
  }
  return updated as Claim;
}

/**
 * 证据新版本产生后，把引用旧版本且已确认的结论标记为 stale（失效）。
 * 由 evidence-repository 在同一事务内调用，不做项目校验（调用方已保证）。
 */
export async function markClaimsStaleForEvidenceVersion(
  db: ImpactDb,
  oldVersionId: string
): Promise<void> {
  const claims = await db.claims.toArray();
  for (const claim of claims) {
    if (claim.reviewState !== "approved") {
      continue;
    }
    if (!claim.citations.some((c) => c.evidenceVersionId === oldVersionId)) {
      continue;
    }
    const updated: Claim = { ...claim, reviewState: "stale", reviewedAt: nowIso() };
    await db.claims.put(updated);
    await recordAudit(db, {
      entityType: "claim",
      entityId: claim.id,
      action: "claim.stale",
      metadata: { supersededVersion: oldVersionId }
    });
  }
}

// ---- createAiClaim -----------------------------------------------------------

export interface NewAiClaimInput {
  kind: Claim["kind"];
  statement: string;
  citations: { evidenceVersionId: string; quote: string }[];
  measurementIds: string[];
  evidenceStrength: Claim["evidenceStrength"];
  privacyRisk: Claim["privacyRisk"];
}

/**
 * AI 导入结论。与 createManualClaim 仅 source 标记和审计动作不同，校验逻辑完全一致。
 * source = "ai"，reviewState 初始为 "pending"。
 */
export async function createAiClaim(
  db: ImpactDb,
  projectId: string,
  activityId: string,
  input: NewAiClaimInput
): Promise<Claim> {
  const ts = nowIso();
  const draft: Claim = {
    id: newId(),
    activityId,
    revision: 1,
    kind: input.kind,
    statement: input.statement,
    citations: input.citations,
    measurementIds: input.measurementIds,
    evidenceStrength: input.evidenceStrength,
    privacyRisk: input.privacyRisk,
    reviewState: "pending",
    source: "ai",
    createdAt: ts
  };
  const claim = parseEntity<Claim>(claimSchema, draft, "AI 结论");

  try {
    await db.transaction(
      "rw",
      [
        db.projects,
        db.activities,
        db.evidenceItems,
        db.evidenceVersions,
        db.measurements,
        db.claims,
        db.auditEvents
      ],
      async () => {
        await assertProjectExists(db, projectId);
        const activityIds = await getProjectActivityIds(db, projectId);
        if (!activityIds.has(activityId)) {
          throw new DomainError("活动不存在", { activityId: "活动不属于当前项目" });
        }
        const validVersionIds = await getActivityVersionIds(db, activityId);
        for (const citation of claim.citations) {
          if (!validVersionIds.has(citation.evidenceVersionId)) {
            throw new DomainError("引用无效", {
              citations: "引用的证据版本不属于当前活动"
            });
          }
        }
        const projectMeasurements = await db.measurements
          .where("activityId")
          .anyOf([...activityIds])
          .toArray();
        const validMeasurementIds = new Set(projectMeasurements.map((m) => m.id));
        for (const mid of claim.measurementIds) {
          if (!validMeasurementIds.has(mid)) {
            throw new DomainError("测量无效", {
              measurementIds: "关联的测量不属于当前项目"
            });
          }
        }
        await db.claims.add(claim);
        await recordAudit(db, {
          entityType: "claim",
          entityId: claim.id,
          action: "claim.ai_imported",
          metadata: { projectId, activityId, source: "ai" }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("AI 结论保存失败，请重试");
  }
  return claim;
}

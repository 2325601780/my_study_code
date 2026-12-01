import type { ConsentRecord } from "@/domain/schemas";
import { consentRecordSchema } from "@/domain/schemas";
import { DomainError, isDomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";
import type { ImpactDb } from "../db";
import { recordAudit } from "./audit-repository";
import { parseEntity } from "./parse";

export interface GrantConsentInput {
  subjectRefType: ConsentRecord["subjectRefType"];
  subjectRefId: string;
  subjectType: ConsentRecord["subjectType"];
  scope: ConsentRecord["scope"];
  note?: string;
}

/** 校验被授权对象存在（证据版本或项目）。 */
async function assertSubjectExists(
  db: ImpactDb,
  subjectRefType: ConsentRecord["subjectRefType"],
  subjectRefId: string
): Promise<void> {
  if (subjectRefType === "evidence_version") {
    const version = await db.evidenceVersions.get(subjectRefId);
    if (!version) {
      throw new DomainError("授权对象不存在", { subjectRefId: "证据版本不存在" });
    }
  } else {
    const project = await db.projects.get(subjectRefId);
    if (!project) {
      throw new DomainError("授权对象不存在", { subjectRefId: "项目不存在" });
    }
  }
}

/** 授予同意：追加一条 granted 记录（同对象同用途以最新为准）。 */
export async function grantConsent(
  db: ImpactDb,
  input: GrantConsentInput
): Promise<ConsentRecord> {
  const ts = nowIso();
  const record = parseEntity<ConsentRecord>(
    consentRecordSchema,
    {
      id: newId(),
      subjectRefType: input.subjectRefType,
      subjectRefId: input.subjectRefId,
      subjectType: input.subjectType,
      scope: input.scope,
      status: "granted",
      recordedAt: ts,
      note: input.note
    },
    "授权记录"
  );
  try {
    await db.transaction(
      "rw",
      [db.projects, db.evidenceVersions, db.consentRecords, db.auditEvents],
      async () => {
        await assertSubjectExists(db, input.subjectRefType, input.subjectRefId);
        await db.consentRecords.add(record);
        await recordAudit(db, {
          entityType: "evidence",
          entityId: input.subjectRefId,
          action: "consent.granted",
          metadata: { scope: input.scope }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("授权保存失败，请重试");
  }
  return record;
}

/** 撤回同意：追加一条 revoked 记录，后续导出排除相关内容。 */
export async function revokeConsent(
  db: ImpactDb,
  subjectRefType: ConsentRecord["subjectRefType"],
  subjectRefId: string,
  scope: ConsentRecord["scope"]
): Promise<ConsentRecord> {
  const ts = nowIso();
  const record = parseEntity<ConsentRecord>(
    consentRecordSchema,
    {
      id: newId(),
      subjectRefType,
      subjectRefId,
      subjectType: "organization",
      scope,
      status: "revoked",
      recordedAt: ts
    },
    "授权记录"
  );
  try {
    await db.transaction(
      "rw",
      [db.projects, db.evidenceVersions, db.consentRecords, db.auditEvents],
      async () => {
        await assertSubjectExists(db, subjectRefType, subjectRefId);
        await db.consentRecords.add(record);
        await recordAudit(db, {
          entityType: "evidence",
          entityId: subjectRefId,
          action: "consent.revoked",
          metadata: { scope }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("撤回授权失败，请重试");
  }
  return record;
}

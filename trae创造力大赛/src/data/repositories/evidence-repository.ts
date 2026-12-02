import type { EvidenceItem, EvidenceVersion } from "@/domain/schemas";
import { evidenceItemSchema, evidenceVersionSchema } from "@/domain/schemas";
import { DomainError, isDomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";
import { computeSha256 } from "@/lib/hash";
import type { ImpactDb } from "../db";
import { recordAudit } from "./audit-repository";
import { parseEntity } from "./parse";
import { assertActivityInProject, assertProjectExists } from "./ref-integrity";
import { markClaimsStaleForEvidenceVersion } from "./claim-repository";

export interface EvidenceVersionInput {
  textContent?: string;
  externalUrl?: string;
  mediaAssetId?: string;
  accessDate?: string;
  privacyRisk: EvidenceVersion["privacyRisk"];
}

export interface NewEvidenceInput {
  sourceType: EvidenceItem["sourceType"];
  label: string;
  version: EvidenceVersionInput;
}

/** 规范化内容字符串，保证同内容同哈希。媒体本轮未启用，media 字段留空。 */
function canonicalVersionContent(input: EvidenceVersionInput): string {
  return [
    "v1",
    `text:${input.textContent ?? ""}`,
    `url:${input.externalUrl ?? ""}`,
    `media:${input.mediaAssetId ?? ""}`
  ].join("|");
}

/** 创建证据项 + 首版本（version=1）。哈希在事务外计算。 */
export async function createEvidence(
  db: ImpactDb,
  projectId: string,
  activityId: string,
  input: NewEvidenceInput
): Promise<{ item: EvidenceItem; version: EvidenceVersion }> {
  const contentHash = await computeSha256(canonicalVersionContent(input.version));
  const ts = nowIso();
  // 两个 id 都预生成，避免「evidenceId 占位空串」触发 uuid 校验失败
  const itemId = newId();
  const versionId = newId();

  const version: EvidenceVersion = parseEntity<EvidenceVersion>(
    evidenceVersionSchema,
    {
      id: versionId,
      evidenceId: itemId,
      version: 1,
      textContent: input.version.textContent,
      externalUrl: input.version.externalUrl,
      mediaAssetId: input.version.mediaAssetId,
      accessDate: input.version.accessDate,
      privacyRisk: input.version.privacyRisk,
      contentHash,
      capturedAt: ts
    },
    "证据版本"
  );

  const item: EvidenceItem = parseEntity<EvidenceItem>(
    evidenceItemSchema,
    {
      id: itemId,
      activityId,
      sourceType: input.sourceType,
      label: input.label,
      currentVersionId: versionId,
      createdAt: ts
    },
    "证据"
  );

  try {
    await db.transaction(
      "rw",
      [db.projects, db.activities, db.evidenceItems, db.evidenceVersions, db.auditEvents],
      async () => {
        await assertProjectExists(db, projectId);
        await assertActivityInProject(db, activityId, projectId);
        await db.evidenceVersions.add(version);
        await db.evidenceItems.add(item);
        await recordAudit(db, {
          entityType: "evidence",
          entityId: item.id,
          action: "evidence.created",
          metadata: { projectId, activityId, version: 1 }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("证据保存失败，请重试");
  }
  return { item, version };
}

/**
 * 证据版本 7 步流程：复制内容并修改 → 新 ID、递增 version、算哈希 → 原版本不变 →
 * 更新 currentVersionId → 查引用旧版结论 → approved 转 stale → 写审计。
 */
export async function createEvidenceVersion(
  db: ImpactDb,
  projectId: string,
  evidenceId: string,
  input: EvidenceVersionInput
): Promise<EvidenceVersion> {
  const contentHash = await computeSha256(canonicalVersionContent(input));

  let newVersion: EvidenceVersion | undefined;
  try {
    await db.transaction(
      "rw",
      [
        db.projects,
        db.activities,
        db.evidenceItems,
        db.evidenceVersions,
        db.claims,
        db.auditEvents
      ],
      async () => {
        await assertProjectExists(db, projectId);
        const item = await db.evidenceItems.get(evidenceId);
        if (!item) {
          throw new DomainError("证据不存在", { evidenceId: "证据不存在" });
        }
        await assertActivityInProject(db, item.activityId, projectId);

        const current = await db.evidenceVersions.get(item.currentVersionId);
        if (!current) {
          throw new DomainError("证据版本不存在", { evidenceId: "当前证据版本缺失" });
        }

        const ts = nowIso();
        newVersion = parseEntity<EvidenceVersion>(
          evidenceVersionSchema,
          {
            id: newId(),
            evidenceId,
            version: current.version + 1,
            textContent: input.textContent,
            externalUrl: input.externalUrl,
            mediaAssetId: input.mediaAssetId,
            accessDate: input.accessDate,
            privacyRisk: input.privacyRisk,
            contentHash,
            capturedAt: ts,
            supersedesVersionId: current.id
          },
          "证据版本"
        );

        await db.evidenceVersions.add(newVersion);
        await db.evidenceItems.update(evidenceId, { currentVersionId: newVersion.id });

        // 引用旧版本的已确认结论转 stale
        await markClaimsStaleForEvidenceVersion(db, current.id);

        await recordAudit(db, {
          entityType: "evidence",
          entityId: evidenceId,
          action: "evidence.versioned",
          metadata: { projectId, version: newVersion.version, supersedes: current.id }
        });
      }
    );
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("证据版本保存失败，请重试");
  }
  return newVersion as EvidenceVersion;
}

// ---- 媒体资产 ---------------------------------------------------------------

import type { MediaAsset } from "@/domain/schemas";
import { mediaAssetSchema } from "@/domain/schemas";
import type { ProcessedImage } from "@/lib/media";

/**
 * 保存媒体资产（按 sha256 去重）。已存在同哈希资产时直接返回已有记录。
 * 媒体不单独写审计——审计挂在所属证据的创建/版本化事件上。
 */
export async function saveMediaAsset(
  db: ImpactDb,
  processed: ProcessedImage
): Promise<MediaAsset> {
  const existing = await db.mediaAssets.where("sha256").equals(processed.sha256).first();
  if (existing) return existing;

  const asset = parseEntity<MediaAsset>(
    mediaAssetSchema,
    {
      id: newId(),
      sha256: processed.sha256,
      mimeType: processed.mimeType,
      fileName: processed.fileName,
      size: processed.size,
      blob: processed.blob,
      createdAt: nowIso()
    },
    "媒体资产"
  );
  await db.mediaAssets.add(asset);
  return asset;
}

/** 按 id 读媒体资产（报告导出 / 预览用）。 */
export async function getMediaAsset(db: ImpactDb, id: string): Promise<MediaAsset | undefined> {
  return db.mediaAssets.get(id);
}

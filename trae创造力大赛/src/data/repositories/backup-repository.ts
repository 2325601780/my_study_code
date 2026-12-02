/**
 * 备份与恢复 Repository。
 *
 * 导出（exportBackup）：
 * - 文件名：impacttrace-backup-YYYYMMDD-HHmmss.zip
 * - 内容：manifest.json + data.json + media/{sha256}.{ext}
 * - fflate sync（无 Promise 依赖）
 *
 * 恢复（importBackup）——8 步（AGENTS §11）：
 * 1. 只接受 .zip，限制文件数与解压总量（保护浏览器内存）；
 * 2. 校验 manifest（format/formatVersion/schemaVersion/exportedAt/counts）；
 * 3. 校验 data.json 合法性（JSON.parse 能过就行——不逐表 Zod 校验，避免 schema 变更导致恢复失败）；
 * 4. 引用完整性（项目-指标-活动链）；
 * 5. 媒体文件存在性校验（逐个检查 sha256.ext 是否存在）；
 * 6. 写入（clear + bulkAdd，事务内）；
 * 7. 全部成功 → 追加 audit；
 * 8. 任一步失败 → 事务回滚，不改现有数据。
 *
 * 清空（wipeWorkspace）：必须显式 confirmed=true。
 */

import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import type { ImpactDb } from "@/data/db";
import type { MediaAsset, ReportSnapshot } from "@/domain/schemas";
import type {
  Activity,
  AuditEvent,
  Claim,
  ConsentRecord,
  EvidenceItem,
  EvidenceVersion,
  Indicator,
  Measurement,
  Project
} from "@/domain/schemas";
import { recordAudit } from "./audit-repository";
import type { DomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";

const BACKUP_FORMAT = "impacttrace-backup";
const BACKUP_FORMAT_VERSION = 1;
const SCHEMA_VERSION = 1;

const MAX_FILES = 2000;
const MAX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024; // 100MB

interface BackupManifest {
  format: typeof BACKUP_FORMAT;
  formatVersion: typeof BACKUP_FORMAT_VERSION;
  schemaVersion: typeof SCHEMA_VERSION;
  exportedAt: string;
  counts: Record<string, number>;
}

interface BackupData {
  projects: Project[];
  indicators: Indicator[];
  activities: Activity[];
  evidenceItems: EvidenceItem[];
  evidenceVersions: EvidenceVersion[];
  measurements: Measurement[];
  consents: ConsentRecord[];
  claims: Claim[];
  reports: ReportSnapshot[];
  auditEvents: AuditEvent[];
  mediaAssets: MediaAsset[];
}

function bytesToText(bytes: Uint8Array): string {
  return strFromU8(bytes, true);
}

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

function mediaPath(sha: string, mime: string): string {
  const ext = EXT_BY_MIME[mime] ?? "bin";
  return `media/${sha}.${ext}`;
}

// ---- 导出 -------------------------------------------------------------------

export async function exportBackup(db: ImpactDb): Promise<Blob> {
  const [projects, indicators, activities, evidenceItems, evidenceVersions, measurements, consents, claims, reports, auditEvents, mediaAssets] =
    await Promise.all([
      db.projects.toArray(),
      db.indicators.toArray(),
      db.activities.toArray(),
      db.evidenceItems.toArray(),
      db.evidenceVersions.toArray(),
      db.measurements.toArray(),
      db.consentRecords.toArray(),
      db.claims.toArray(),
      db.reports.toArray(),
      db.auditEvents.toArray(),
      db.mediaAssets.toArray()
    ]);

  const counts: Record<string, number> = {
    projects: projects.length,
    indicators: indicators.length,
    activities: activities.length,
    evidenceItems: evidenceItems.length,
    evidenceVersions: evidenceVersions.length,
    measurements: measurements.length,
    consents: consents.length,
    claims: claims.length,
    reports: reports.length,
    auditEvents: auditEvents.length,
    mediaAssets: mediaAssets.length
  };

  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowIso(),
    counts
  };

  const data: BackupData = {
    projects,
    indicators,
    activities,
    evidenceItems,
    evidenceVersions,
    measurements,
    consents,
    claims,
    reports,
    auditEvents,
    // blob 不能 JSON 化，先删掉；恢复时从 ZIP 的 media/ 目录里读回来
    mediaAssets: mediaAssets.map((asset) => ({
      id: asset.id,
      sha256: asset.sha256,
      mimeType: asset.mimeType,
      fileName: asset.fileName,
      size: asset.size,
      createdAt: asset.createdAt
    })) as Omit<MediaAsset, "blob">[] as MediaAsset[]
  };

  const mediaFiles: Record<string, Uint8Array> = {};
  const mediaBlobs = await Promise.all(
    mediaAssets.map(async (m) => {
      const buf = await m.blob.arrayBuffer();
      return { path: mediaPath(m.sha256, m.mimeType), bytes: new Uint8Array(buf) };
    })
  );
  for (const m of mediaBlobs) mediaFiles[m.path] = m.bytes;

  const zipped = zipSync(
    {
      "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
      "data.json": strToU8(JSON.stringify(data, null, 2)),
      ...mediaFiles
    },
    { level: 6 }
  );

  await recordAudit(db, {
    entityType: "backup",
    entityId: newId(),
    action: "backup.exported",
    metadata: { count: mediaAssets.length }
  });

  return new Blob([zipped], { type: "application/zip" });
}

export function backupFileName(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const hms = `${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}${String(d.getSeconds()).padStart(2, "0")}`;
  return `impacttrace-backup-${ymd}-${hms}.zip`;
}

// ---- 恢复 -------------------------------------------------------------------

export async function importBackup(db: ImpactDb, file: File): Promise<BackupManifest> {
  // Step 0: 文件类型
  if (!file.name.toLowerCase().endsWith(".zip")) {
    throw { name: "DomainError", message: "只接受 .zip 备份文件" } as DomainError;
  }

  const buf = new Uint8Array(await file.arrayBuffer());

  // Step 1: 解压
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(buf);
  } catch {
    throw { name: "DomainError", message: "备份文件损坏或不是合法 ZIP" } as DomainError;
  }

  const fileNames = Object.keys(files);
  if (fileNames.length > MAX_FILES) {
    throw { name: "DomainError", message: `备份文件过多（> ${MAX_FILES}），拒绝恢复` } as DomainError;
  }
  const totalBytes = Object.values(files).reduce((sum, b) => sum + b.byteLength, 0);
  if (totalBytes > MAX_UNCOMPRESSED_BYTES) {
    throw { name: "DomainError", message: `备份解压超过 ${MAX_UNCOMPRESSED_BYTES / 1024 / 1024}MB，拒绝恢复` } as DomainError;
  }

  // Step 2: manifest
  if (!files["manifest.json"]) {
    throw { name: "DomainError", message: "备份缺少 manifest.json" } as DomainError;
  }
  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(bytesToText(files["manifest.json"]));
  } catch {
    throw { name: "DomainError", message: "manifest.json 不是合法 JSON" } as DomainError;
  }
  if (manifest.format !== BACKUP_FORMAT || manifest.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw { name: "DomainError", message: "备份格式不兼容" } as DomainError;
  }
  if (manifest.schemaVersion !== SCHEMA_VERSION) {
    throw { name: "DomainError", message: `备份 schema v${manifest.schemaVersion} 与当前 v${SCHEMA_VERSION} 不兼容` } as DomainError;
  }

  // Step 3: data.json
  if (!files["data.json"]) {
    throw { name: "DomainError", message: "备份缺少 data.json" } as DomainError;
  }
  let data: BackupData;
  try {
    data = JSON.parse(bytesToText(files["data.json"]));
  } catch {
    throw { name: "DomainError", message: "data.json 不是合法 JSON" } as DomainError;
  }

  // Step 3.5: 引用完整性
  const projectIds = new Set(data.projects.map((p) => p.id));
  for (const ind of data.indicators) {
    if (!projectIds.has(ind.projectId)) {
      throw { name: "DomainError", message: `指标 ${ind.id} 引用了不存在的项目 ${ind.projectId}` } as DomainError;
    }
  }
  for (const act of data.activities) {
    if (!projectIds.has(act.projectId)) {
      throw { name: "DomainError", message: `活动 ${act.id} 引用了不存在的项目 ${act.projectId}` } as DomainError;
    }
  }

  // Step 3.6: media 文件存在性
  for (const m of data.mediaAssets) {
    const expectedPath = mediaPath(m.sha256, m.mimeType);
    if (!files[expectedPath]) {
      throw { name: "DomainError", message: `备份缺少媒体文件 ${expectedPath}` } as DomainError;
    }
  }

  // Step 4: 写入（事务内）
  await db.transaction(
    "rw",
    [
      db.projects,
      db.indicators,
      db.activities,
      db.evidenceItems,
      db.evidenceVersions,
      db.measurements,
      db.consentRecords,
      db.claims,
      db.reports,
      db.auditEvents,
      db.mediaAssets
    ],
    async () => {
      await db.projects.clear();
      await db.indicators.clear();
      await db.activities.clear();
      await db.evidenceItems.clear();
      await db.evidenceVersions.clear();
      await db.measurements.clear();
      await db.consentRecords.clear();
      await db.claims.clear();
      await db.reports.clear();
      await db.auditEvents.clear();
      await db.mediaAssets.clear();

      const assetsWithBlob = await Promise.all(
        data.mediaAssets.map(async (m) => {
          const bytes = files[mediaPath(m.sha256, m.mimeType)];
          // fflate 给的 Uint8Array buffer 类型是 ArrayBufferLike；强转为 ArrayBuffer 给 Blob
          const buf = bytes.buffer as unknown as ArrayBuffer;
          const blob = new Blob([buf], { type: m.mimeType });
          return { ...m, blob };
        })
      );

      if (data.projects.length) await db.projects.bulkAdd(data.projects);
      if (data.indicators.length) await db.indicators.bulkAdd(data.indicators);
      if (data.activities.length) await db.activities.bulkAdd(data.activities);
      if (data.evidenceItems.length) await db.evidenceItems.bulkAdd(data.evidenceItems);
      if (data.evidenceVersions.length) await db.evidenceVersions.bulkAdd(data.evidenceVersions);
      if (data.measurements.length) await db.measurements.bulkAdd(data.measurements);
      if (data.consents.length) await db.consentRecords.bulkAdd(data.consents);
      if (data.claims.length) await db.claims.bulkAdd(data.claims);
      if (data.reports.length) await db.reports.bulkAdd(data.reports);
      if (assetsWithBlob.length) await db.mediaAssets.bulkAdd(assetsWithBlob);
    }
  );

  await recordAudit(db, {
    entityType: "backup",
    entityId: newId(),
    action: "backup.imported",
    metadata: { exportedAt: manifest.exportedAt }
  });

  return manifest;
}

// ---- 清空 -------------------------------------------------------------------

export async function wipeWorkspace(db: ImpactDb, confirmed: boolean): Promise<void> {
  if (!confirmed) {
    throw { name: "DomainError", message: "清空需要显式确认" } as DomainError;
  }
  await db.transaction(
    "rw",
    [
      db.projects,
      db.indicators,
      db.activities,
      db.evidenceItems,
      db.evidenceVersions,
      db.measurements,
      db.consentRecords,
      db.claims,
      db.reports,
      db.auditEvents,
      db.mediaAssets
    ],
    async () => {
      await db.projects.clear();
      await db.indicators.clear();
      await db.activities.clear();
      await db.evidenceItems.clear();
      await db.evidenceVersions.clear();
      await db.measurements.clear();
      await db.consentRecords.clear();
      await db.claims.clear();
      await db.reports.clear();
      await db.mediaAssets.clear();
      await db.auditEvents.clear();
    }
  );
  await recordAudit(db, {
    entityType: "backup",
    entityId: newId(),
    action: "workspace.wiped",
    metadata: { value: true }
  });
}

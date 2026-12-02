/**
 * 报告 Repository：写入 ReportSnapshot + 审计。
 *
 * 约束（AGENTS §6）：
 * - 报告不可编辑；"更新"即创建新版本；
 * - 所有写入在事务内；
 * - 生成 action = "report.generated"。
 */

import type { ImpactDb } from "@/data/db";
import type { ReportSnapshot } from "@/domain/schemas";
import { reportSnapshotSchema } from "@/domain/schemas";
import { parseEntity } from "./parse";
import { nowIso, newId } from "@/lib/id";
import { recordAudit } from "./audit-repository";
import { isDomainError, DomainError } from "@/domain/errors";

export async function createReportSnapshot(
  db: ImpactDb,
  snapshot: Omit<ReportSnapshot, "id" | "generatedAt"> & { generatedAt?: string }
): Promise<ReportSnapshot> {
  const ts = nowIso();
  const full: ReportSnapshot = parseEntity<ReportSnapshot>(
    reportSnapshotSchema,
    { ...snapshot, id: newId(), generatedAt: snapshot.generatedAt ?? ts },
    "报告快照"
  );

  try {
    await db.transaction(
      "rw",
      [db.reports, db.auditEvents, db.projects],
      async () => {
        // 项目必须存在（软删除的也不许生成报告）
        const project = await db.projects.get(full.projectId);
        if (!project || project.status === "archived") {
          throw new DomainError("项目不存在或已归档");
        }
        await db.reports.add(full);
        await recordAudit(db, {
          entityType: "report",
          entityId: full.id,
          action: "report.generated",
          metadata: {
            projectId: full.projectId,
            audience: full.audience,
            version: full.version,
            claimCount: full.claimSnapshot.length
          }
        });
      }
    );
  } catch (err) {
    if (isDomainError(err)) throw err;
    const e = err as Error;
    console.error(`[report-repo] createReportSnapshot failed: ${e.name}: ${e.message}`);
    throw new DomainError("报告保存失败，请重试");
  }
  return full;
}

/** 取项目最新报告。 */
export async function getLatestReport(
  db: ImpactDb,
  projectId: string,
  audience?: "public" | "funder"
): Promise<ReportSnapshot | null> {
  // v1 索引为 [projectId+audience+version]，不存在 [projectId+audience]；
  // 用 projectId 索引 + filter 过滤 audience，避免 SchemaError。
  const list = await db.reports.where("projectId").equals(projectId).toArray();
  const filtered = audience ? list.filter((r) => r.audience === audience) : list;
  filtered.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
  return filtered[0] ?? null;
}

/** 取项目所有报告（按 audience + version）。 */
export async function listReports(
  db: ImpactDb,
  projectId: string
): Promise<ReportSnapshot[]> {
  return db.reports.where("projectId").equals(projectId).reverse().sortBy("generatedAt");
}

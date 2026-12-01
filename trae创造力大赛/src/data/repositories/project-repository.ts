import type { Project } from "@/domain/schemas";
import { projectSchema } from "@/domain/schemas";
import { DomainError, isDomainError } from "@/domain/errors";
import { nowIso, newId } from "@/lib/id";
import type { ImpactDb } from "../db";
import { recordAudit } from "./audit-repository";

/** 创建项目所需字段（系统字段由仓库填充）。 */
export type NewProjectInput = Omit<
  Project,
  "id" | "schemaVersion" | "status" | "createdAt" | "updatedAt"
>;

/** Zod 解析失败转为带字段名的 DomainError。 */
function parseProject(input: unknown): Project {
  const result = projectSchema.safeParse(input);
  if (!result.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join(".") || "form";
      fieldErrors[key] ??= issue.message;
    }
    throw new DomainError("项目信息校验失败", fieldErrors);
  }
  return result.data;
}

/** 列出未归档项目，按更新时间倒序。 */
export async function listProjects(db: ImpactDb): Promise<Project[]> {
  const list = await db.projects.toArray();
  return list
    .filter((project) => project.status !== "archived")
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
}

/** 在事务中创建项目并记录审计，失败回滚。 */
export async function createProject(db: ImpactDb, input: NewProjectInput): Promise<Project> {
  const ts = nowIso();
  const draft: Project = {
    ...input,
    id: newId(),
    schemaVersion: 1,
    status: "active",
    createdAt: ts,
    updatedAt: ts
  };
  const project = parseProject(draft);

  try {
    await db.transaction("rw", db.projects, db.auditEvents, async () => {
      await db.projects.add(project);
      await recordAudit(db, {
        entityType: "project",
        entityId: project.id,
        action: "project.created",
        metadata: { name: project.name }
      });
    });
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    throw new DomainError("项目保存失败，请重试");
  }
  return project;
}

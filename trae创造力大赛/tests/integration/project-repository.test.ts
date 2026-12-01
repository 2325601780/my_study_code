import { describe, it, expect } from "vitest";
import { createImpactDb, type ImpactDb } from "@/data/db";
import { createProject, listProjects, type NewProjectInput } from "@/data/repositories/project-repository";
import { isDomainError } from "@/domain/errors";

const validInput: NewProjectInput = {
  name: "测试项目",
  organizationName: "测试机构",
  problem: "社区长者不会使用视频通话。",
  goal: "帮助 10 位长者独立完成视频通话。",
  changeHypothesis: "一对一陪伴练习能提升独立操作能力。",
  beneficiaryGroup: "60 岁以上社区长者",
  startDate: "2026-11-01T00:00:00.000Z",
  endDate: "2026-12-05T00:00:00.000Z"
};

function freshDb(): ImpactDb {
  return createImpactDb(`test-proj-${Math.random().toString(36).slice(2)}`);
}

describe("project repository", () => {
  it("creates a project and writes an audit event in one transaction", async () => {
    const db = freshDb();
    const project = await createProject(db, validInput);

    expect(project.id).toBeTruthy();
    expect(project.status).toBe("active");
    expect(project.schemaVersion).toBe(1);

    const list = await listProjects(db);
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(project.id);

    const audits = await db.auditEvents.toArray();
    expect(audits).toHaveLength(1);
    expect(audits[0].action).toBe("project.created");
    expect(audits[0].entityId).toBe(project.id);
  });

  it("rejects invalid input with field errors and rolls back", async () => {
    const db = freshDb();
    let thrown: unknown;
    try {
      await createProject(db, { ...validInput, name: "", organizationName: "" });
    } catch (error) {
      thrown = error;
    }

    expect(isDomainError(thrown)).toBe(true);
    if (isDomainError(thrown)) {
      expect(thrown.fieldErrors.name).toBeTruthy();
    }

    // 事务回滚：项目与审计都不应写入
    expect(await db.projects.count()).toBe(0);
    expect(await db.auditEvents.count()).toBe(0);
    expect(await listProjects(db)).toHaveLength(0);
  });

  it("excludes archived projects from the list", async () => {
    const db = freshDb();
    const active = await createProject(db, validInput);
    const archived = await createProject(db, { ...validInput, name: "已归档项目" });
    await db.projects.update(archived.id, { status: "archived" });

    const list = await listProjects(db);
    expect(list.map((p) => p.id)).toEqual([active.id]);
  });
});

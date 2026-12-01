import { useLiveQuery } from "dexie-react-hooks";
import type { ImpactDb } from "@/data/db";
import type { Project } from "@/domain/schemas";

/** 响应式查询未归档项目，按更新时间倒序；首次加载返回 undefined。 */
export function useProjects(db: ImpactDb): Project[] | undefined {
  return useLiveQuery(
    async () => {
      const list = await db.projects.toArray();
      return list
        .filter((project) => project.status !== "archived")
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    },
    [db]
  );
}

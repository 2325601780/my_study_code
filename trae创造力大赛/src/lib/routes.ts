/** hash 路由构造与解析。所有路由用 hash，保证 file:// 双击可导航。 */

export const routes = {
  home: () => "#/",
  workspace: () => "#/workspace",
  demo: () => "#/demo",
  demoProject: () => "#/demo/project",
  demoActivity: () => "#/demo/activity",
  demoEvidence: () => "#/demo/evidence",
  demoReport: () => "#/demo/report",
  demoReportInternal: () => "#/demo/report/internal",
  project: (projectId: string) => `#/workspace/projects/${projectId}`,
  projectActivityNew: (projectId: string) => `#/workspace/projects/${projectId}/activities/new`,
  projectActivity: (projectId: string, activityId: string) =>
    `#/workspace/projects/${projectId}/activities/${activityId}`,
  projectEvidence: (projectId: string) => `#/workspace/projects/${projectId}/evidence`,
  projectReport: (projectId: string) => `#/workspace/projects/${projectId}/report`,
  projectReportInternal: (projectId: string) =>
    `#/workspace/projects/${projectId}/report/internal`
};

export type RouteMatch =
  | { name: "home" }
  | { name: "workspace" }
  | { name: "demo" }
  | { name: "demo-project" }
  | { name: "demo-activity" }
  | { name: "demo-evidence" }
  | { name: "demo-report" }
  | { name: "demo-report-internal" }
  | { name: "project-detail"; projectId: string }
  | { name: "project-activity-new"; projectId: string }
  | { name: "project-activity"; projectId: string; activityId: string }
  | { name: "project-evidence"; projectId: string }
  | { name: "project-report"; projectId: string; audience?: "public" | "funder" }
  | { name: "not-found" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** 解析 hash 路径（不含前导 #）为命名路由。 */
export function matchRoute(path: string): RouteMatch {
  const clean = path.replace(/^#/, "") || "/";
  if (clean === "/") return { name: "home" };
  if (clean === "/workspace") return { name: "workspace" };
  if (clean === "/demo") return { name: "demo" };
  if (clean === "/demo/project") return { name: "demo-project" };
  if (clean === "/demo/activity") return { name: "demo-activity" };
  if (clean === "/demo/evidence") return { name: "demo-evidence" };
  if (clean === "/demo/report") return { name: "demo-report" };
  if (clean === "/demo/report/internal") return { name: "demo-report-internal" };

  const real = clean.match(/^\/workspace\/projects\/([^/]+)(?:\/(.+))?$/);
  if (real) {
    const projectId = real[1];
    if (!UUID_RE.test(projectId)) {
      return { name: "not-found" };
    }
    const sub = real[2];
    if (!sub) {
      return { name: "project-detail", projectId };
    }
    if (sub === "activities/new") return { name: "project-activity-new", projectId };
    if (sub === "evidence") return { name: "project-evidence", projectId };
    if (sub === "report") return { name: "project-report", projectId, audience: "public" };
    if (sub === "report/internal") return { name: "project-report", projectId, audience: "funder" };
    const activityMatch = sub.match(/^activities\/([^/]+)$/);
    if (activityMatch && UUID_RE.test(activityMatch[1])) {
      return { name: "project-activity", projectId, activityId: activityMatch[1] };
    }
    return { name: "not-found" };
  }
  return { name: "not-found" };
}

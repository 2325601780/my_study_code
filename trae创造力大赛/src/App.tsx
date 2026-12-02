import { useEffect, useState } from "react";
import { ActivityCapturePage } from "@/components/activity/activity-capture-page";
import { DemoPage } from "@/components/demo/demo-page";
import { EvidenceReviewPage } from "@/components/evidence/evidence-review-page";
import { HomePage } from "@/components/home/home-page";
import { AppHeader } from "@/components/layout/app-header";
import { ProjectDetailPage } from "@/components/project/project-detail-page";
import { InternalReportPage } from "@/components/report/internal-report-page";
import { PublicReportPage } from "@/components/report/public-report-page";
import { ReportPage } from "@/components/report/report-page";
import { WorkspacePage } from "@/components/workspace/workspace-page";
import { matchRoute } from "@/lib/routes";

function readRoute(): string {
  const path = window.location.hash.replace(/^#/, "");
  return path || "/";
}

function renderRoute(route: string) {
  const match = matchRoute(route);
  switch (match.name) {
    case "home":
      return <HomePage />;
    case "workspace":
      return <WorkspacePage />;
    case "demo":
      return <DemoPage />;
    case "demo-project":
      return <ProjectDetailPage mode="demo" />;
    case "demo-activity":
      return <ActivityCapturePage mode="demo" />;
    case "demo-evidence":
      return <EvidenceReviewPage mode="demo" />;
    case "demo-report":
      return <PublicReportPage />;
    case "demo-report-internal":
      return <InternalReportPage />;
    case "project-detail":
      return <ProjectDetailPage mode="real" projectId={match.projectId} />;
    case "project-activity-new":
      return <ActivityCapturePage key={`${match.projectId}:new`} mode="real" projectId={match.projectId} />;
    case "project-activity":
      return (
        <ActivityCapturePage
          key={`${match.projectId}:${match.activityId}`}
          mode="real"
          projectId={match.projectId}
          activityId={match.activityId}
        />
      );
    case "project-evidence":
      return <EvidenceReviewPage mode="real" projectId={match.projectId} />;
    case "project-report":
      return (
        <ReportPage
          key={`${match.projectId}:${match.audience ?? "public"}`}
          projectId={match.projectId}
          audience={match.audience ?? "public"}
        />
      );
    default:
      return (
        <main className="wrap" style={{ padding: "72px 0", minHeight: "60vh" }}>
          <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 32 }}>页面不存在</h1>
          <p style={{ marginTop: 16, color: "var(--ink-secondary)" }}>
            <a href="#/">返回首页</a>
          </p>
        </main>
      );
  }
}

export function App() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const handleHashChange = () => setRoute(readRoute());
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  return (
    <>
      <AppHeader route={route} />
      {renderRoute(route)}
    </>
  );
}

/**
 * real 模式报告页。读取最新快照，双版本切换、下载 HTML、打印 PDF。
 * 没有快照时显示生成提示 + 按钮（自动生成公开版 + 内部版）。
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { localDb } from "@/data/db";
import { useProject } from "@/hooks/use-project";
import {
  generateReportSnapshot,
  filterClaims,
  type ReportAudience,
  type FilterResult
} from "@/domain/report";
import { createReportSnapshot, getLatestReport } from "@/data/repositories/report-repository";
import { routes } from "@/lib/routes";
import { formatDotDate } from "@/lib/dates";
import { downloadReportHtml } from "@/lib/report-export";
import { Toast, useToast } from "@/components/ui/primitives";
import type { ReportSnapshot } from "@/domain/schemas";

interface Props {
  projectId: string;
  audience?: ReportAudience;
}

export function ReportPage({ projectId, audience = "public" }: Props) {
  // ---- 所有 hooks 必须在顶部，严禁放在条件 return 之后 ----
  const vm = useProject(projectId, localDb);
  const paperRef = useRef<HTMLElement>(null);
  const { message, show } = useToast();

  const [activeAudience, setActiveAudience] = useState<ReportAudience>(audience);
  const [snapshots, setSnapshots] = useState<
    { public: ReportSnapshot | null; funder: ReportSnapshot | null }
  >({ public: null, funder: null });
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [rawClaims, setRawClaims] = useState<import("@/domain/schemas").Claim[]>([]);

  // 读报告：仅在项目切换时读库。
  // 生成成功后由 handleGenerate 直接 setSnapshots，不依赖此 effect 重读——
  // 否则 generating 状态变化会触发 effect，旧数据的异步读回写会覆盖新快照（竞态）。
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pub = await getLatestReport(localDb, projectId, "public");
        const funder = await getLatestReport(localDb, projectId, "funder");
        if (!cancelled) {
          setSnapshots({ public: pub, funder });
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  // 当 vm 就绪时读原始 claims
  useEffect(() => {
    if (vm === null || vm === undefined) return;
    const activityIds = vm.activities.map((a) => a.id);
    if (activityIds.length === 0) {
      setRawClaims([]);
      return;
    }
    localDb.claims.where("activityId").anyOf(activityIds).toArray().then(setRawClaims);
  }, [vm?.project.id]);

  const currentSnapshot =
    activeAudience === "public" ? snapshots.public : snapshots.funder;

  // useMemo 预览必须在条件 return 之前，保证每次渲染钩子数量相同
  const filterPreview = useMemo<Record<ReportAudience, FilterResult> | null>(() => {
    if (vm === null || vm === undefined) return null;
    const common = {
      project: vm.project,
      indicators: vm.indicators,
      activities: vm.activities,
      evidenceItems: vm.evidenceItems,
      evidenceVersions: vm.evidenceVersions,
      measurements: vm.measurements,
      consents: vm.consents,
      claims: rawClaims,
      existingReportVersions: []
    };
    return {
      public: filterClaims(common, "public"),
      funder: filterClaims(common, "funder")
    };
  }, [vm, rawClaims]);

  // ---- 事件处理（纯函数，不触发 hooks） ----

  const handleGenerate = async () => {
    if (!vm) return;
    // 9.4 公开操作前最后检查（仅首次生成时提示，避免每次改版都打断）
    if (!snapshots.public && !snapshots.funder) {
      const ok = window.confirm(
        "这份成果卡不会包含未确认结论或高风险内容。确认生成？"
      );
      if (!ok) return;
    }
    setGenerating(true);
    setError("");
    try {
      const versions = (await localDb.reports.where("projectId").equals(projectId).toArray())
        .map((r) => r.version);

      const commonInput = {
        project: vm.project,
        indicators: vm.indicators,
        activities: vm.activities,
        evidenceItems: vm.evidenceItems,
        evidenceVersions: vm.evidenceVersions,
        measurements: vm.measurements,
        consents: vm.consents,
        claims: rawClaims,
        existingReportVersions: versions
      };
      const [pubSnap, funderSnap] = await Promise.all([
        generateReportSnapshot(commonInput, "public"),
        generateReportSnapshot(commonInput, "funder")
      ]);
      await Promise.all([
        createReportSnapshot(localDb, pubSnap),
        createReportSnapshot(localDb, funderSnap)
      ]);
      setSnapshots({ public: pubSnap, funder: funderSnap });
      setActiveAudience("public");
      show(`已生成公开版 v${pubSnap.version} 与内部版 v${funderSnap.version}`);
    } catch (err) {
      setError((err as Error).message);
      show("生成失败：" + (err as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const downloadHtml = () => {
    if (!currentSnapshot) return;
    const audienceLabel = activeAudience === "public" ? "公开成果卡" : "资助方报告";
    const projectName = vm?.project.name ?? "报告";
    // snap.html 是 fragment，包完整文档供独立打开
    const fullDoc = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${projectName} · ${audienceLabel}</title>
<style>
  body { font-family: -apple-system, system-ui, "PingFang SC", "Microsoft YaHei", sans-serif; max-width: 720px; margin: 48px auto; padding: 0 24px; color: #222; background: #fafafa; }
  @media print { body { margin: 0; background: white; } }
</style>
</head>
<body>
${currentSnapshot.html}
</body>
</html>`;
    downloadReportHtml(`益迹-${projectName}-${audienceLabel}.html`, fullDoc);
    show(`${audienceLabel}已下载`);
  };

  // ---- 条件 return（必须在所有 hooks 之后） ----

  if (vm === undefined) {
    return (
      <main className="wrap">
        <p className="muted" style={{ padding: "48px 0" }}>正在读取报告…</p>
      </main>
    );
  }

  if (!vm?.project) {
    return (
      <main className="wrap">
        <p className="muted" style={{ padding: "48px 0" }}>项目不存在</p>
      </main>
    );
  }

  // 无快照 → 显示生成提示
  if (!currentSnapshot) {
    return (
      <main className="wrap">
        <nav className={`crumb`} aria-label="面包屑" style={{ marginTop: 16 }}>
          <a href={routes.project(projectId)}>项目</a>
          <span aria-hidden="true">/</span>
          <span>报告</span>
        </nav>
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28, marginTop: 24 }}>报告</h1>

        <p className="muted" style={{ maxWidth: 560 }}>
          公开版只会写进已确认、没有高风险、并且已取得公开授权的结论；
          资助方报告可以包含低风险内容，但需要取得内部授权。
        </p>

        <div className="row-actions" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? "生成中…" : "生成公开版 + 内部版报告"}
          </button>
        </div>

        {filterPreview ? (
          <table style={{ marginTop: 24, borderCollapse: "collapse", width: "100%", maxWidth: 520 }}>
            <tbody>
              <tr style={{ borderBottom: "1px solid var(--line)" }}>
                <td style={{ padding: "8px 0" }}>公开版将包含</td>
                <td style={{ padding: "8px 0", textAlign: "right", fontFamily: "monospace" }}>
                  {filterPreview.public.readiness.includedCount} 条结论 · {filterPreview.public.readiness.excludedCount} 排除
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid var(--line)" }}>
                <td style={{ padding: "8px 0" }}>内部版将包含</td>
                <td style={{ padding: "8px 0", textAlign: "right", fontFamily: "monospace" }}>
                  {filterPreview.funder.readiness.includedCount} 条结论 · {filterPreview.funder.readiness.excludedCount} 排除
                </td>
              </tr>
            </tbody>
          </table>
        ) : null}

        {error ? (
          <p className="muted" style={{ color: "#a02020", marginTop: 16 }}>{error}</p>
        ) : null}

        <Toast message={message} />
      </main>
    );
  }

  // 有快照 → 显示报告
  const snap = currentSnapshot;
  const isPublic = activeAudience === "public";
  const preview = filterPreview?.[activeAudience];
  const highRiskCount = preview?.readiness.highRiskCount ?? 0;
  const authorizedSources = snap.evidenceVersionSnapshot.length;

  // S07 工具栏：横向文字 tab（非分段胶囊），激活项 hairline 下划线
  const tabStyle = (active: boolean): React.CSSProperties => ({
    minHeight: 44,
    padding: "10px 0",
    border: 0,
    borderBottom: `2px solid ${active ? "var(--primary)" : "transparent"}`,
    background: "none",
    color: active ? "var(--ink)" : "var(--ink-secondary)",
    fontWeight: active ? 600 : 400,
    cursor: "pointer"
  });

  return (
    <main className="wrap">
      <nav className={`crumb`} aria-label="面包屑" style={{ marginTop: 16 }}>
        <a href={routes.project(projectId)}>项目</a>
        <span aria-hidden="true">/</span>
        <span>报告</span>
      </nav>

      {/* S07 页面头：左侧标题 + 版本，右侧 audience 文字 tab */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 24,
          paddingTop: 48
        }}
      >
        <div>
          <h1
            style={{
              margin: 0,
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(28px, 3vw, 38px)",
              letterSpacing: "-0.015em"
            }}
          >
            {isPublic ? "公开成果卡" : "资助方报告"}
          </h1>
          <p className="muted small" style={{ marginTop: 8 }}>
            版本 v{snap.version} · 生成于 {formatDotDate(snap.generatedAt)}
          </p>
        </div>
        <div role="group" aria-label="报告类型" style={{ display: "flex", gap: 24 }}>
          <button
            type="button"
            style={tabStyle(activeAudience === "public")}
            onClick={() => setActiveAudience("public")}
            disabled={!snapshots.public}
            aria-current={activeAudience === "public" ? "page" : undefined}
          >
            公开成果卡
          </button>
          <button
            type="button"
            style={tabStyle(activeAudience === "funder")}
            onClick={() => setActiveAudience("funder")}
            disabled={!snapshots.funder}
            aria-current={activeAudience === "funder" ? "page" : undefined}
          >
            资助方报告
          </button>
        </div>
      </div>

      {/* S07 布局：左纸张 720 + 右控制栏 320；窄屏自动堆叠 */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 48,
          alignItems: "flex-start",
          justifyContent: "space-between",
          padding: "32px 0 72px"
        }}
      >
        {/* fragment 自带纸面样式（S07：720px / surface / hairline / shadow），外层不再加边框与内边距 */}
        <article
          ref={paperRef}
          style={{ flex: "1 1 560px", minWidth: 0, maxWidth: 720 }}
          aria-label="报告纸张"
          dangerouslySetInnerHTML={{ __html: snap.html }}
        />

        {/* S07 右下控制栏：准备这份报告 */}
        <aside
          aria-label="准备这份报告"
          style={{
            flex: "0 1 320px",
            minWidth: 260,
            display: "grid",
            gap: 12,
            paddingTop: 16,
            borderTop: "2px solid var(--primary)"
          }}
        >
          <p style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>准备这份报告</p>

          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--hairline)", fontSize: 15 }}>
            <span>已确认结论</span>
            <span className="mono" style={{ fontWeight: 600 }}>{snap.claimSnapshot.length} 条</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--hairline)", fontSize: 15 }}>
            <span>已授权来源</span>
            <span className="mono" style={{ fontWeight: 600 }}>{authorizedSources} 条</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--hairline)", fontSize: 15 }}>
            <span>排除高风险内容</span>
            <span className="mono" style={{ fontWeight: 600 }}>{highRiskCount} 条</span>
          </div>

          <p className="muted small" style={{ margin: 0 }}>
            {isPublic ? "所有进入公开版的结论均已取得公开授权。" : "内部版允许低风险内容，需内部授权。"}
          </p>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
            <a href={routes.projectEvidence(projectId)} className="btn-text small">
              查看完整来源
            </a>
            <a href={routes.projectEvidence(projectId)} className="btn-text small">
              编辑报告范围
            </a>
            <a href="#/workspace" className="btn-text small">
              下载备份
            </a>
          </div>

          <div style={{ display: "grid", gap: 8, marginTop: 4 }}>
            <button type="button" className="btn btn-primary" onClick={downloadHtml}>
              下载 HTML
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              打印 PDF
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleGenerate}
              disabled={generating}
            >
              {generating ? "生成中…" : "生成新版本"}
            </button>
          </div>

          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            内容指纹 {snap.contentHash.slice(0, 16)}… · 生成后不可编辑
          </p>
        </aside>
      </div>

      {error ? (
        <p className="muted" style={{ color: "#a02020", marginBottom: 16 }}>{error}</p>
      ) : null}

      <Toast message={message} />
    </main>
  );
}

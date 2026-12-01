import { useRef } from "react";
import { useDemoProject } from "@/hooks/use-demo";
import { demoReportCopy } from "@/data/demo/demo-data";
import { formatDotDate, formatMonthRange } from "@/lib/dates";
import { Toast, useToast } from "@/components/ui/primitives";
import { downloadReportHtml } from "@/lib/report-export";
import styles from "./internal-report-page.module.css";

export function InternalReportPage() {
  const paperRef = useRef<HTMLElement>(null);
  const demo = useDemoProject();
  const { message, show } = useToast();

  const downloadHtml = () => {
    if (!paperRef.current) {
      return;
    }
    downloadReportHtml(
      "益迹-资助方报告.html",
      `<main class="wrap" style="padding: 32px">${paperRef.current.outerHTML}</main>`
    );
    show("资助方报告已下载");
  };

  if (!demo) {
    return (
      <main className="wrap">
        <p className="muted" style={{ padding: "48px 0" }}>
          正在加载示例…
        </p>
      </main>
    );
  }

  const { project, metricViews, internalReport } = demo;
  const codeByVersion = new Map(
    internalReport.appendix.map((item) => [item.evidenceVersionId, item.code])
  );
  const citeCode = (evidenceVersionId: string | undefined) =>
    evidenceVersionId ? codeByVersion.get(evidenceVersionId) : undefined;

  const ratioMetric = metricViews.find(
    (m) => m.indicator.aggregation === "ratio" && !m.missingEvidence
  );
  const measuredClaim = internalReport.included.find((c) => c.kind === "measured_outcome");
  const feedbackClaim = internalReport.included.find((c) => c.kind === "feedback");

  return (
    <main className="wrap">
      <div className={styles.pageHead}>
        <div>
          <h1>资助方报告</h1>
          <p>版本 v1 · 合成示例数据</p>
        </div>
        <div className={styles.seg} role="group" aria-label="报告类型">
          <a href="#/demo/report">公开成果卡</a>
          <a href="#/demo/report/internal" aria-current="page">
            资助方报告
          </a>
        </div>
      </div>

      <div className={`${styles.scopeNote} ${styles.paperPage}`}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 4v3.5M7 9.5v0.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span>本报告含未公开的受益人原话，仅供内部与资助方审阅，不可直接对外发布。</span>
      </div>

      <article className={`${styles.paper} ${styles.paperPage}`} ref={paperRef}>
        <div className={styles.brandRow}>
          <b>益迹</b>
          <span>资助方报告</span>
        </div>
        <h1>{project.name}</h1>
        <p className={styles.sub}>
          {project.organizationName} · {formatMonthRange(project.startDate, project.endDate)} · 版本
          v1
        </p>

        <h2>摘要</h2>
        <p className={styles.lead}>{demoReportCopy.internal.summary}</p>

        <h2>问题与目标</h2>
        <p>
          <b>问题：</b>
          {project.problem}
        </p>
        <p>
          <b>目标：</b>
          {project.goal}
        </p>

        {measuredClaim && ratioMetric ? (
          <>
            <h2>发生的变化</h2>
            <p>
              <span className={styles.bigNum}>
                {ratioMetric.result.numerator} / {ratioMetric.result.denominator}
              </span>{" "}
              {measuredClaim.text.replace(/^\d+\s*\/\s*\d+\s*位\s*/, "")}
              {measuredClaim.sources[0] ? (
                <>
                  {" "}
                  <a href="#/demo/evidence" className={styles.marg}>
                    来源 {citeCode(measuredClaim.sources[0].evidenceVersionId)}
                  </a>
                </>
              ) : null}
            </p>
          </>
        ) : null}

        {feedbackClaim ? (
          <>
            <h2>受益人反馈</h2>
            <blockquote className={styles.quote}>
              {feedbackClaim.text}
              <footer>
                匿名转述 · 已授权
                {feedbackClaim.sources[0] ? (
                  <>
                    {" "}
                    <a href="#/demo/evidence" className={styles.marg}>
                      来源 {citeCode(feedbackClaim.sources[0].evidenceVersionId)}
                    </a>
                  </>
                ) : null}
              </footer>
            </blockquote>
          </>
        ) : null}

        <h2>指标明细</h2>
        <table className={styles.metricTable}>
          <thead>
            <tr>
              <th>指标</th>
              <th>实际</th>
              <th>目标</th>
              <th>完成度</th>
            </tr>
          </thead>
          <tbody>
            {metricViews.map((metric) => {
              const rate = metric.completionRate;
              return (
                <tr key={metric.indicator.id}>
                  <td>{metric.indicator.name}</td>
                  <td>{metric.actualText}</td>
                  <td>{metric.targetText || "—"}</td>
                  <td>
                    {rate === undefined ? (
                      <span className="muted">—</span>
                    ) : (
                      `${Math.round(rate * 100)}%`
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <h2>证据附录</h2>
        <ol className={styles.appendix}>
          {internalReport.appendix.map((item) => (
            <li key={item.evidenceVersionId}>
              <span className={styles.appCode}>{item.code}</span>
              <div>
                <div className={styles.appLabel}>{item.label}</div>
                <div className={styles.appDate}>
                  {item.date} · {item.scope}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <h2>方法限制</h2>
        <p className={styles.limit}>{demoReportCopy.internal.methodLimitations.join(" ")}</p>

        <div className={styles.paperFoot}>
          <span>生成时间 {formatDotDate(project.updatedAt)} · 版本 v1</span>
          <span>数据边界：含内部授权内容，不外发</span>
        </div>
      </article>

      <div className={styles.reportActions}>
        <button type="button" className="btn btn-primary" onClick={downloadHtml}>
          下载 HTML
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
          打印 PDF
        </button>
      </div>

      <Toast message={message} />
    </main>
  );
}

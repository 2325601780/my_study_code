import { useRef } from "react";
import { useDemoProject } from "@/hooks/use-demo";
import { demoReportCopy } from "@/data/demo/demo-data";
import { formatDotDate, formatMonthRange } from "@/lib/dates";
import { Toast, useToast } from "@/components/ui/primitives";
import { downloadReportHtml } from "@/lib/report-export";
import styles from "./public-report-page.module.css";

export function PublicReportPage() {
  const paperRef = useRef<HTMLElement>(null);
  const demo = useDemoProject();
  const { message, show } = useToast();

  const downloadHtml = () => {
    if (!paperRef.current) {
      return;
    }
    downloadReportHtml(
      "益迹-公开成果卡.html",
      `<main class="wrap" style="padding: 32px">${paperRef.current.outerHTML}</main>`
    );
    show("公开成果卡已下载");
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

  const { project, activities, metricViews, readiness, publicReport } = demo;
  const codeByVersion = new Map(
    publicReport.appendix.map((item) => [item.evidenceVersionId, item.code])
  );
  const citeCode = (evidenceVersionId: string | undefined) =>
    evidenceVersionId ? codeByVersion.get(evidenceVersionId) : undefined;

  const served = metricViews.find(
    (m) => m.indicator.aggregation === "cumulative" && m.indicator.unit === "人"
  )?.actualText;
  const hours = metricViews.find(
    (m) => m.indicator.aggregation === "cumulative" && m.indicator.unit === "小时"
  )?.actualText;
  const ratioMetric = metricViews.find(
    (m) => m.indicator.aggregation === "ratio" && !m.missingEvidence
  );
  const measuredClaim = publicReport.included.find((c) => c.kind === "measured_outcome");
  const otherClaims = publicReport.included.filter((c) => c.kind !== "measured_outcome");

  return (
    <main className="wrap">
      <div className={styles.pageHead}>
        <div>
          <h1>公开成果卡</h1>
          <p>版本 v1 · 合成示例数据</p>
        </div>
        <div className={styles.seg} role="group" aria-label="报告类型">
          <a href="#/demo/report" aria-current="page">
            公开成果卡
          </a>
          <a href="#/demo/report/internal">资助方报告</a>
        </div>
      </div>

      <div className={styles.cardLayout}>
        <article className={`${styles.paper} ${styles.paperPage}`} ref={paperRef}>
          <div className={styles.brandRow}>
            <b>益迹</b>
            <span>公开成果卡</span>
          </div>
          <h1>{demoReportCopy.public.title}</h1>
          <p className={styles.sub}>
            {project.name} · {project.organizationName} ·{" "}
            {formatMonthRange(project.startDate, project.endDate)}
          </p>
          <p className={styles.lead}>{demoReportCopy.public.lead}</p>

          <div className={styles.pBlock}>
            <h3>问题</h3>
            <p>{project.problem}</p>
          </div>

          <div className={styles.pBlock}>
            <h3>我们做了什么</h3>
            <p>
              共开展 {activities.length} 场陪伴课堂，累计服务 {served ?? "—"}，投入{" "}
              {hours ?? "—"} 志愿时长。{" "}
              {publicReport.appendix[0] ? (
                <a href="#/demo/evidence" className={styles.marg}>
                  来源 {publicReport.appendix[0].code}
                </a>
              ) : null}
            </p>
          </div>

          {measuredClaim && ratioMetric ? (
            <div className={styles.pBlock}>
              <h3>发生的变化</h3>
              <p>
                <span className={styles.bigNum}>
                  {ratioMetric.result.numerator} / {ratioMetric.result.denominator}
                </span>{" "}
                {measuredClaim.text.replace(/^\d+\s*\/\s*\d+\s*位?/, "")}
                {measuredClaim.sources[0] ? (
                  <>
                    {" "}
                    <a href="#/demo/evidence" className={styles.marg}>
                      来源 {citeCode(measuredClaim.sources[0].evidenceVersionId)}
                    </a>
                  </>
                ) : null}
              </p>
            </div>
          ) : null}

          {otherClaims.length > 0 ? (
            <div className={styles.pBlock}>
              <h3>还观察到</h3>
              <ul>
                {otherClaims.map((claim) => (
                  <li key={claim.id}>
                    {claim.text}
                    {claim.sources[0] ? (
                      <>
                        {" "}
                        <a href="#/demo/evidence" className={styles.marg}>
                          来源 {citeCode(claim.sources[0].evidenceVersionId)}
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className={styles.pBlock}>
            <h3>方法限制</h3>
            <p>
              样本量 {ratioMetric?.result.sampleSize ?? 0}{" "}
              人，非对照组；结果用于项目改进，不证明长期影响。
            </p>
          </div>

          <div className={styles.paperFoot}>
            <span>
              生成时间 {formatDotDate(project.updatedAt)} · 版本 v1
            </span>
            <span>数据边界：仅含已确认且已授权的结论</span>
          </div>
        </article>

        <aside className={styles.control} aria-label="准备这份报告">
          <p className={styles.asideHead}>准备这份报告</p>
          <div className={styles.cRow}>
            <span>已确认结论</span>
            <span className="mono">{publicReport.included.length} 条</span>
          </div>
          <div className={styles.cRow}>
            <span>已授权来源</span>
            <span className="mono">{publicReport.appendix.length} 条</span>
          </div>
          <div className={styles.cRow}>
            <span>排除高风险内容</span>
            <span className="mono">{readiness.highRiskCount} 条</span>
          </div>
          <p className={`small ${styles.consentStatus}`}>
            所有已确认结论的授权均有效。
          </p>
          <div className={styles.links}>
            <a href="#/demo/evidence" className="btn-text small">
              查看完整来源
            </a>
            <a href="#/demo/evidence" className="btn-text small">
              编辑报告范围
            </a>
            <button
              type="button"
              className="btn-text small"
              onClick={() => show("备份功能将在后续阶段支持")}
            >
              下载备份
            </button>
          </div>
          <div className={styles.controlActions}>
            <button type="button" className="btn btn-primary" onClick={downloadHtml}>
              下载 HTML
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              打印 PDF
            </button>
          </div>
        </aside>
      </div>

      <Toast message={message} />
    </main>
  );
}

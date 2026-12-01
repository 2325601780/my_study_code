import { useDemoProject } from "@/hooks/use-demo";
import { formatMonthRange, formatShortDate } from "@/lib/dates";
import ui from "@/components/ui/ui.module.css";
import styles from "./demo-page.module.css";

export function DemoPage() {
  const demo = useDemoProject();

  if (!demo) {
    return (
      <main className="wrap">
        <p className="muted" style={{ padding: "48px 0" }}>
          正在加载示例…
        </p>
      </main>
    );
  }

  const { project, metricViews, activities, evidenceItems, readiness } = demo;
  const evidenceCountFor = (activityId: string) =>
    evidenceItems.filter((item) => item.activityId === activityId).length;

  return (
    <main className="wrap">
      <nav className={ui.crumb} aria-label="面包屑">
        <a href="#/workspace">工作台</a>
        <span aria-hidden="true">/</span>
        <span>{project.name}</span>
      </nav>

      <div className={styles.projHead}>
        <div>
          <h1 className={styles.title}>{project.name}</h1>
          <div className={styles.tags}>
            <span className={`${ui.tag} ${ui.tagGhost}`}>示例项目</span>
            <span className={`${ui.tag} ${ui.stMuted}`}>合成示例数据</span>
          </div>
          <p className={styles.meta}>
            {project.organizationName} · {formatMonthRange(project.startDate, project.endDate)}
          </p>
          <p className={styles.goal}>{project.goal}</p>
          <div className={styles.ctas}>
            <a href="#/demo/evidence" className="btn btn-primary">
              继续审核证据
            </a>
            <a href="#/demo/report" className="btn btn-secondary">
              查看公开成果卡
            </a>
          </div>
        </div>

        <aside className={ui.readiness} aria-label="证据准备度">
          <p className={ui.asideHead}>证据准备度</p>
          <div className={ui.rRow}>
            <span>待确认结论</span>
            <span className={ui.rVal}>{readiness.toConfirmCount} 条</span>
          </div>
          <div className={ui.rRow}>
            <span>待补证</span>
            <span className={ui.rVal}>{readiness.needEvidenceCount} 条</span>
          </div>
          <div className={ui.rRow}>
            <span>隐私风险</span>
            <span className={ui.rVal}>{readiness.highRiskCount} 项</span>
          </div>
          <div className={styles.readinessAction}>
            <a href="#/demo/evidence" className={`btn btn-primary ${styles.fullBtn}`}>
              审核这 {readiness.toConfirmCount} 条
            </a>
            <p className={styles.hint}>公开报告只会使用你确认过的结论。</p>
          </div>
        </aside>
      </div>

      <section className={styles.content} aria-labelledby="metrics-title">
        <h2 id="metrics-title" className={ui.secTitle}>
          指标
        </h2>
        <div className={ui.ledger}>
          {metricViews.map((metric) => (
            <div
              key={metric.indicator.id}
              className={`${ui.ledgerRow} ${metric.missingEvidence ? ui.isMissing : ""}`}
            >
              <span className={ui.name}>{metric.indicator.name}</span>
              <span className={ui.sub}>
                {metric.missingEvidence ? (
                  <span className={ui.missingNote}>待补测量</span>
                ) : (
                  <>
                    {metric.indicator.methodNote}
                    {metric.targetText ? ` · ${metric.targetText}` : ""}
                    {metric.sourceCount > 0 ? (
                      <>
                        {" "}
                        ·{" "}
                        <a href="#/demo/evidence" className="btn-text small">
                          查看 {metric.sourceCount} 条来源
                        </a>
                      </>
                    ) : null}
                  </>
                )}
              </span>
              <span className={`${ui.val} ${metric.missingEvidence ? ui.valMuted : ""}`}>
                {metric.actualText}
              </span>
            </div>
          ))}
        </div>

        <h2 className={ui.secTitle}>活动时间线</h2>
        <div className={ui.timeline}>
          {activities.map((activity) => (
            <div className={ui.tRow} key={activity.id}>
              <span className={ui.tDate}>{formatShortDate(activity.date)}</span>
              <div>
                <div className={ui.tTitle}>{activity.title}</div>
                <div className={ui.tMeta}>
                  {activity.beneficiaryCount} 位长者 · {activity.volunteerCount} 名志愿者 ·{" "}
                  {activity.volunteerHours} 小时 · {evidenceCountFor(activity.id)} 条证据
                </div>
              </div>
              <a href="#/demo/activity" className={`btn btn-secondary btn-sm ${ui.tAction}`}>
                打开活动
              </a>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

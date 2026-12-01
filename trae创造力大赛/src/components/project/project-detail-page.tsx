import { useState } from "react";
import type { ProjectViewModel } from "@/data/project-view-model";
import { useDemoProject } from "@/hooks/use-demo";
import { useProject } from "@/hooks/use-project";
import { localDb } from "@/data/db";
import { removeIndicator } from "@/data/repositories/indicator-repository";
import { isDomainError } from "@/domain/errors";
import { routes } from "@/lib/routes";
import { formatShortDate } from "@/lib/dates";
import { Toast, useToast } from "@/components/ui/primitives";
import ui from "@/components/ui/ui.module.css";
import styles from "./project-detail-page.module.css";
import { IndicatorForm } from "./indicator-form";
import { MeasurementForm } from "./measurement-form";

interface Props {
  mode: "demo" | "real";
  projectId?: string;
}

export function ProjectDetailPage({ mode, projectId }: Props) {
  const isReal = mode === "real";
  const demo = useDemoProject();
  const real = useProject(isReal ? projectId : undefined, localDb);
  const vm: ProjectViewModel | null | undefined = isReal ? real : demo;

  const { message: toast, show } = useToast();
  const [indicatorForm, setIndicatorForm] = useState<{ open: boolean; editingId: string | null }>({
    open: false,
    editingId: null
  });
  const [measuringIndicatorId, setMeasuringIndicatorId] = useState<string | null>(null);
  const [deletingIndicatorId, setDeletingIndicatorId] = useState<string | null>(null);

  if (vm === undefined) {
    return (
      <main className="wrap">
        <p className="muted" style={{ padding: "48px 0" }}>
          {isReal ? "正在读取项目…" : "正在加载示例…"}
        </p>
      </main>
    );
  }
  if (vm === null) {
    return (
      <main className="wrap">
        <nav className={ui.crumb} aria-label="面包屑">
          <a href="#/workspace">工作台</a>
        </nav>
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28, marginTop: 24 }}>项目不存在</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          该项目可能已被删除。<a href="#/workspace">返回工作台</a>
        </p>
      </main>
    );
  }

  const { project, indicators, metricViews, activities, evidenceItems, evidenceVersions, measurements, readiness } = vm;
  const evidenceCountFor = (activityId: string) =>
    evidenceItems.filter((item) => item.activityId === activityId).length;

  const hrefActivity = isReal ? routes.projectActivityNew(projectId as string) : routes.demoActivity();
  const hrefEvidence = isReal ? routes.projectEvidence(projectId as string) : routes.demoEvidence();

  const completeActivities = activities.filter((a) => a.status === "complete");
  const editingIndicator = indicatorForm.editingId
    ? indicators.find((i) => i.id === indicatorForm.editingId)
    : undefined;

  const openAddIndicator = () => {
    setIndicatorForm({ open: true, editingId: null });
    setMeasuringIndicatorId(null);
  };
  const openEditIndicator = (id: string) => {
    setIndicatorForm({ open: true, editingId: id });
    setMeasuringIndicatorId(null);
  };
  const closeIndicatorForm = () => setIndicatorForm({ open: false, editingId: null });
  const toggleMeasuring = (id: string) =>
    setMeasuringIndicatorId((cur) => (cur === id ? null : id));
  const handleDeleteIndicator = async (id: string) => {
    try {
      await removeIndicator(localDb, projectId as string, id);
      show("指标已删除");
      setDeletingIndicatorId(null);
      if (measuringIndicatorId === id) {
        setMeasuringIndicatorId(null);
      }
    } catch (error) {
      if (isDomainError(error)) {
        show(Object.values(error.fieldErrors)[0] ?? error.message);
      } else {
        show("删除失败，请重试");
      }
    }
  };

  return (
    <main className="wrap">
      <nav className={ui.crumb} aria-label="面包屑">
        <a href={isReal ? routes.workspace() : routes.demo()}>
          {isReal ? "工作台" : "示例"}
        </a>
        <span aria-hidden="true">/</span>
        <span>{project.name}</span>
      </nav>

      <div className={styles.detailTitle}>
        <div className={styles.thread} aria-hidden="true" />
        <div>
          <div className={`row-actions ${styles.tagsRow}`}>
            {isReal ? (
              <span className={`${ui.tag} ${ui.tagGhost}`}>本机项目</span>
            ) : (
              <>
                <span className={`${ui.tag} ${ui.tagGhost}`}>示例项目</span>
                <span className={`${ui.tag} ${ui.stMuted}`}>合成示例数据</span>
              </>
            )}
          </div>
          <h1>{project.name}</h1>
          <p className={styles.hyp}>假设：{project.changeHypothesis}</p>
          <div className={styles.ctas}>
            <a href={hrefActivity} className="btn btn-primary">
              记录活动
            </a>
            <a href={hrefEvidence} className="btn btn-secondary">
              审核证据
            </a>
          </div>
        </div>
      </div>

      <div className={styles.grid}>
        <div>
          <div className={styles.secHead}>
            <h2 className={ui.secTitle}>指标</h2>
            {isReal && metricViews.length < 5 && !indicatorForm.open ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={openAddIndicator}>
                添加指标
              </button>
            ) : null}
          </div>

          {isReal && indicatorForm.open ? (
            <IndicatorForm
              projectId={projectId as string}
              mode={indicatorForm.editingId ? "edit" : "create"}
              indicator={editingIndicator}
              onSaved={closeIndicatorForm}
              onCancel={closeIndicatorForm}
            />
          ) : null}

          {metricViews.length === 0 ? (
            <p className="muted small">
              {isReal
                ? "还没有指标。点击「添加指标」，设置 1–5 个衡量成效的指标。"
                : "还没有指标。在项目设置中添加 1–5 个指标后，这里会显示进度。"}
            </p>
          ) : (
            <div className={ui.ledger}>
              {metricViews.map((metric) => (
                <div key={metric.indicator.id}>
                  <div
                    className={`${ui.ledgerRow} ${metric.missingEvidence ? ui.isMissing : ""}`}
                  >
                    <span className={ui.name}>{metric.indicator.name}</span>
                    <span className={ui.sub}>
                      {metric.missingEvidence ? (
                        <span className={ui.missingNote}>待补测量</span>
                      ) : metric.sourceCount > 0 ? (
                        <a href={hrefEvidence} className="btn-text small">
                          查看 {metric.sourceCount} 条来源
                        </a>
                      ) : (
                        <span className="muted small">—</span>
                      )}
                      {isReal ? (
                        <span className={styles.rowActions}>
                          <button
                            type="button"
                            className="btn-text small"
                            onClick={() => toggleMeasuring(metric.indicator.id)}
                          >
                            {measuringIndicatorId === metric.indicator.id ? "收起测量" : "记录测量"}
                          </button>
                          <button
                            type="button"
                            className="btn-text small"
                            onClick={() => openEditIndicator(metric.indicator.id)}
                          >
                            编辑
                          </button>
                          {deletingIndicatorId === metric.indicator.id ? (
                            <>
                              <span className="muted small">确认删除？</span>
                              <button
                                type="button"
                                className="btn-text small"
                                onClick={() => handleDeleteIndicator(metric.indicator.id)}
                              >
                                确认
                              </button>
                              <button
                                type="button"
                                className="btn-text small"
                                onClick={() => setDeletingIndicatorId(null)}
                              >
                                取消
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn-text small"
                              onClick={() => setDeletingIndicatorId(metric.indicator.id)}
                            >
                              删除
                            </button>
                          )}
                        </span>
                      ) : null}
                    </span>
                    <span className={`${ui.val} ${metric.missingEvidence ? ui.valMuted : ""}`}>
                      {metric.actualText}
                    </span>
                  </div>
                  {isReal && measuringIndicatorId === metric.indicator.id ? (
                    <div className={styles.metricForm}>
                      <MeasurementForm
                        projectId={projectId as string}
                        indicator={metric.indicator}
                        activities={completeActivities}
                        evidenceItems={evidenceItems}
                        evidenceVersions={evidenceVersions}
                        measurements={measurements}
                        onSaved={() => setMeasuringIndicatorId(null)}
                        onCancel={() => setMeasuringIndicatorId(null)}
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          <h2 className={ui.secTitle}>活动</h2>
          {activities.length === 0 ? (
            <p className="muted small">还没有活动记录。</p>
          ) : (
            <div className={ui.timeline}>
              {activities.map((activity) => (
                <div className={ui.tRow} key={activity.id}>
                  <span className={ui.tDate}>{formatShortDate(activity.date)}</span>
                  <div>
                    <div className={ui.tTitle}>
                      {activity.title}
                      {activity.status === "draft" ? (
                        <span className={`${ui.tag} ${ui.stMuted}`} style={{ marginLeft: 8 }}>
                          草稿
                        </span>
                      ) : null}
                    </div>
                    <div className={ui.tMeta}>
                      {activity.beneficiaryCount} 位受益人 · {activity.volunteerCount} 名志愿者
                      · {activity.volunteerHours} 小时 · {evidenceCountFor(activity.id)} 条证据
                    </div>
                  </div>
                  {isReal ? (
                    <a
                      href={routes.projectActivity(projectId as string, activity.id)}
                      className={`btn btn-secondary btn-sm ${ui.tAction}`}
                    >
                      打开活动
                    </a>
                  ) : (
                    <a href={routes.demoActivity()} className={`btn btn-secondary btn-sm ${ui.tAction}`}>
                      打开活动
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className={`${ui.readiness} ${styles.aside}`} aria-label="报告前的检查">
          <p className={ui.asideHead}>报告前的检查</p>
          <div className={ui.rRow}>
            <span>{readiness.toConfirmCount} 条结论等待确认</span>
            <span className={ui.rVal}>{readiness.toConfirmCount}</span>
          </div>
          <div className={ui.rRow}>
            <span>{readiness.missingEvidenceIndicatorCount} 项指标缺少测量</span>
            <span className={ui.rVal}>{readiness.missingEvidenceIndicatorCount}</span>
          </div>
          <div className={ui.rRow}>
            <span>{readiness.highRiskCount} 项隐私风险</span>
            <span className={ui.rVal}>{readiness.highRiskCount}</span>
          </div>
          <div className={styles.asideActions}>
            <a href={hrefEvidence} className="btn btn-primary">
              开始审核
            </a>
            <a href={hrefEvidence} className="btn btn-secondary">
              查看缺失证据
            </a>
          </div>
          <p className={`small muted ${styles.asideNote}`}>
            公开报告只使用已确认且有授权的结论。
          </p>
        </aside>
      </div>

      <div className={styles.barMobile}>
        <a href={hrefEvidence} className={`btn btn-primary ${styles.barButton}`}>
          开始审核
        </a>
      </div>

      <Toast message={toast} />
    </main>
  );
}

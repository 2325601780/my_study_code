import { useState } from "react";
import type { ClaimStatus } from "@/domain/types";
import type { ProjectViewModel } from "@/data/project-view-model";
import { useDemoProject } from "@/hooks/use-demo";
import { useProject } from "@/hooks/use-project";
import { localDb } from "@/data/db";
import { routes } from "@/lib/routes";
import { approveClaim, rejectClaim } from "@/data/repositories/claim-repository";
import { isDomainError } from "@/domain/errors";
import type { ProjectClaimView } from "@/data/project-view-model";
import ui from "@/components/ui/ui.module.css";
import { Notice, Seal, StatusTag, Toast, useToast } from "@/components/ui/primitives";
import styles from "./evidence-review-page.module.css";

const FILTERS = [
  { id: "all", label: "全部" },
  { id: "pending", label: "待确认" },
  { id: "confirmed", label: "已确认" },
  { id: "need", label: "待补证" },
  { id: "risk", label: "高风险" }
] as const;

type Filter = (typeof FILTERS)[number]["id"];

interface Props {
  mode: "demo" | "real";
  projectId?: string;
}

function matchesFilter(view: ProjectClaimView, filter: Filter): boolean {
  if (filter === "pending") return view.status === "pending";
  if (filter === "confirmed") return view.status === "confirmed";
  if (filter === "need") return view.status === "need-evidence";
  if (filter === "risk") return view.status === "high-risk" || view.status === "missing-auth";
  return true;
}

const KIND_LABEL: Record<ProjectClaimView["kind"], string> = {
  observation: "观察",
  feedback: "反馈",
  measured_outcome: "测量成果"
};

function reasonText(status: ClaimStatus): string {
  switch (status) {
    case "pending":
      return "";
    case "need-evidence":
      return "补充出处后才能确认。";
    case "missing-auth":
      return "未取得公开授权，此内容只能用于内部报告。";
    case "high-risk":
      return "照片中可能包含个人信息，需先处理后再确认。";
    case "confirmed":
      return "已确认，出处已连接。";
    case "excluded":
      return "已排除，不进入任何报告。";
  }
}

export function EvidenceReviewPage({ mode, projectId }: Props) {
  const isReal = mode === "real";
  const demo = useDemoProject();
  const real = useProject(isReal ? projectId : undefined, localDb);
  const vm: ProjectViewModel | null | undefined = isReal ? real : demo;

  const [overrides, setOverrides] = useState<Record<string, ClaimStatus>>({});
  const [selectedId, setSelectedId] = useState<string>("");
  const [filter, setFilter] = useState<Filter>("all");
  const [detailMode, setDetailMode] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { message: toast, show } = useToast();

  if (vm === undefined) {
    return (
      <main className="wrap">
        <p className="muted" style={{ padding: "48px 0" }}>
          {isReal ? "正在读取结论…" : "正在加载示例…"}
        </p>
      </main>
    );
  }
  if (vm === null) {
    return (
      <main className="wrap">
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28 }}>项目不存在</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          <a href="#/workspace">返回工作台</a>
        </p>
      </main>
    );
  }

  const claimViews = vm.claimViews.map((view) => ({
    ...view,
    status: isReal ? view.status : (overrides[view.id] ?? view.status)
  }));
  const visibleClaims = claimViews.filter((claim) => matchesFilter(claim, filter));
  const defaultSelected =
    claimViews.find((claim) => claim.status === "pending")?.id ?? claimViews[0]?.id ?? "";
  const effectiveSelectedId = selectedId || defaultSelected;
  const selected = claimViews.find((claim) => claim.id === effectiveSelectedId);

  const hrefProject = isReal ? routes.project(projectId as string) : routes.demoProject();
  const hrefReport = isReal ? routes.project(projectId as string) : routes.demoReport();

  if (claimViews.length === 0 && isReal) {
    return (
      <main className="wrap">
        <nav className={ui.crumb} aria-label="面包屑">
          <a href={hrefProject}>项目</a>
          <span aria-hidden="true">/</span>
          <span>证据审核</span>
        </nav>
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28, marginTop: 24 }}>还没有候选结论</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: 560 }}>
          先在活动中记录证据和测量，再整理为候选结论。每条结论都需要有出处，才能进入报告。
        </p>
        <div className="row-actions" style={{ marginTop: 24 }}>
          <a href={routes.projectActivityNew(projectId as string)} className="btn btn-primary">
            记录活动
          </a>
          <a href={hrefProject} className="btn btn-secondary">
            返回项目
          </a>
        </div>
        <Toast message={toast} />
      </main>
    );
  }

  if (!selected) {
    return null;
  }

  const canConfirm = selected.status === "pending" && selected.sources.length > 0;
  const canExclude = selected.status !== "excluded" && selected.status !== "confirmed";

  const confirmClaim = async () => {
    if (!canConfirm || submitting) {
      return;
    }
    if (isReal) {
      setSubmitting(true);
      try {
        await approveClaim(localDb, projectId as string, selected.id);
        setConfirmedId(selected.id);
        setStatusMessage("已确认，出处已连接。");
      } catch (error) {
        const msg = isDomainError(error)
          ? Object.values(error.fieldErrors)[0] ?? error.message
          : "确认失败，请重试";
        setStatusMessage(msg);
        show(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    setOverrides((prev) => ({ ...prev, [selected.id]: "confirmed" }));
    setConfirmedId(selected.id);
    setStatusMessage("已确认，出处已连接到公开成果卡。");
  };

  const excludeClaim = async () => {
    if (!canExclude || submitting) {
      return;
    }
    if (!window.confirm("排除后，这条结论不会进入任何报告。确定排除吗？")) {
      return;
    }
    if (isReal) {
      setSubmitting(true);
      try {
        await rejectClaim(localDb, projectId as string, selected.id);
        setStatusMessage("已排除这条结论。");
      } catch (error) {
        const msg = isDomainError(error)
          ? Object.values(error.fieldErrors)[0] ?? error.message
          : "排除失败，请重试";
        setStatusMessage(msg);
        show(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    setOverrides((prev) => ({ ...prev, [selected.id]: "excluded" }));
    setStatusMessage("已排除这条结论。");
  };

  return (
    <main className="wrap">
      <nav className={ui.crumb} aria-label="面包屑">
        <a href={hrefProject}>项目</a>
        <span aria-hidden="true">/</span>
        <span>{vm.project.name}</span>
        <span aria-hidden="true">/</span>
        <span>证据审核</span>
      </nav>

      <div className={styles.reviewHead}>
        <div>
          <h1>证据审核</h1>
          <div className={styles.tabs} role="group" aria-label="结论筛选">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        {isReal ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => show("报告生成将在后续阶段支持")}
          >
            生成公开成果卡
          </button>
        ) : (
          <a href={hrefReport} className="btn btn-primary">
            生成公开成果卡
          </a>
        )}
      </div>

      <div className={`${ui.notice} ${ui.noticeAi} ${styles.aiBand}`} role="status" aria-live="polite">
        <span>
          {isReal ? "共" : "AI 已整理"} {claimViews.length} 条候选结论。每条候选都附有原文，最终是否采用由你决定。
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => show("手动添加候选结论将在后续阶段支持")}
        >
          手动添加候选结论
        </button>
      </div>

      <div className={`${styles.reviewGrid} ${detailMode ? styles.detailMode : ""}`}>
        <nav className={styles.claimIndex} aria-label="结论列表">
          {visibleClaims.length === 0 ? (
            <p className="muted small">这个筛选下没有结论。</p>
          ) : (
            visibleClaims.map((claim) => (
              <button
                key={claim.id}
                type="button"
                className={styles.claimItem}
                aria-pressed={claim.id === selected.id}
                onClick={() => {
                  setSelectedId(claim.id);
                  setDetailMode(true);
                  setSourcesOpen(false);
                  setStatusMessage("");
                  setConfirmedId(null);
                  window.scrollTo(0, 0);
                }}
              >
                <div className={styles.claimText}>{claim.text}</div>
                <div className={styles.claimMeta}>
                  <StatusTag status={claim.status} />
                  <span className={styles.sourceCount}>来源 {claim.sources.length} 条</span>
                </div>
              </button>
            ))
          )}
        </nav>

        <article className={styles.editor} aria-labelledby="editorTitle">
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${styles.mobileBack}`}
            onClick={() => {
              setDetailMode(false);
              setSourcesOpen(false);
            }}
          >
            返回列表
          </button>
          <div className={styles.kicker}>
            <span>{KIND_LABEL[selected.kind]}</span>
            <span>
              <Seal
                status={selected.status}
                animate={confirmedId === selected.id && selected.status === "confirmed"}
              />
            </span>
          </div>
          <h2 id="editorTitle">先看出处，再决定怎么表达。</h2>
          <p className={styles.claimTextLarge}>{selected.text}</p>

          <div className={styles.checkList}>
            <div>
              <span>来源</span>
              <b>{selected.sources.length} 条</b>
            </div>
            <div>
              <span>证据强度</span>
              <b>{selected.sources.length ? selected.sources[0].type : "无"}</b>
            </div>
            <div>
              <span>样本</span>
              <b>{selected.sampleText}</b>
            </div>
            <div>
              <span>授权</span>
              <b>{selected.sources.length ? selected.sources[0].scope : "—"}</b>
            </div>
          </div>

          {selected.status === "need-evidence" ? (
            <Notice className={styles.note}>
              “{selected.text}”缺少出处记录。请补充测量或删除此结论。
            </Notice>
          ) : null}
          {selected.status === "high-risk" ? (
            <Notice tone="risk" className={styles.note}>
              照片中可能包含个人信息。公开成果卡将隐藏原图。
            </Notice>
          ) : null}

          <div className={styles.actions}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canConfirm || submitting}
              onClick={confirmClaim}
            >
              确认这条结论
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={!canExclude || submitting}
              onClick={excludeClaim}
            >
              排除这条结论
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSourcesOpen(true)}
            >
              查看来源
            </button>
          </div>
          <p className={styles.reason} aria-live="polite">
            {reasonText(selected.status)}
          </p>
          <p className={`small ${styles.reviewHint}`}>
            高风险或未授权内容不会进入公开成果卡。
          </p>
          <p className={`small ${styles.reviewStatus}`} aria-live="polite">
            {statusMessage}
          </p>
        </article>

        <aside
          className={`${styles.sources} ${sourcesOpen ? styles.sourcesOpen : ""}`}
          aria-label="这句话从哪里来"
        >
          <div className={`row-actions ${styles.sourcesHead}`}>
            <h2>这句话从哪里来</h2>
            <button
              type="button"
              className={`btn btn-secondary btn-sm ${styles.sheetClose}`}
              onClick={() => setSourcesOpen(false)}
            >
              关闭来源
            </button>
          </div>

          {selected.sources.length === 0 ? (
            <div className={`${styles.srcItem} ${styles.srcDash}`}>
              <div className={styles.srcMeta}>没有找到原文出处</div>
              <blockquote>尚无原文可以引用。请补充记录后再确认。</blockquote>
            </div>
          ) : (
            selected.sources.map((source, index) => {
              const isRisk = source.scope.includes("风险");
              const isInternal = source.scope.includes("仅限内部") && !isRisk;
              return (
                <div
                  key={`${source.evidenceVersionId}-${index}`}
                  className={`${styles.srcItem} ${isRisk ? styles.srcRisk : ""}`}
                >
                  <div className={styles.srcMeta}>
                    <span>来源 {index + 1}</span>
                    <span>{source.type}</span>
                    <span className="mono">{source.date}</span>
                  </div>
                  <blockquote>{source.text}</blockquote>
                  <p className={styles.srcScope}>
                    <span
                      className={`${ui.tag} ${isRisk ? ui.stRisk : isInternal ? ui.stWarn : ui.stOk}`}
                    >
                      {isRisk ? "▲ " : isInternal ? "⊘ " : "✓ "}
                      {source.scope}
                    </span>
                  </p>
                </div>
              );
            })
          )}

          {selected.status === "high-risk" ? (
            <Notice tone="risk" className={`small ${styles.note}`}>
              照片中可能包含个人信息。公开成果卡将隐藏原图。
            </Notice>
          ) : null}
        </aside>
      </div>

      <Toast message={toast} />
    </main>
  );
}

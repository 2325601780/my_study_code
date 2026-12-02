import { useState } from "react";
import type { ClaimStatus } from "@/domain/types";
import type { ProjectViewModel } from "@/data/project-view-model";
import { useDemoProject } from "@/hooks/use-demo";
import { useProject } from "@/hooks/use-project";
import { localDb } from "@/data/db";
import { routes } from "@/lib/routes";
import {
  approveClaim,
  rejectClaim,
  createManualClaim
} from "@/data/repositories/claim-repository";
import { isDomainError, DomainError } from "@/domain/errors";
import type { ProjectClaimView } from "@/data/project-view-model";
import type { Claim } from "@/domain/schemas";
import ui from "@/components/ui/ui.module.css";
import { Notice, Seal, StatusTag, Toast, useToast } from "@/components/ui/primitives";
import { isAiConfigured } from "@/ai/config";
import { extractClaims, hintFor, AiError } from "@/ai/extract";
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
  const [extracting, setExtracting] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState<string>("");
  const { message: toast, show } = useToast();

  // ---- 手动创建表单状态（real 模式） --------------------------------------
  interface ManualFormState {
    open: boolean;
    activityId: string;
    kind: Claim["kind"];
    statement: string;
    citationVersionId: string;
    citationQuote: string;
    measurementIds: string[];
    evidenceStrength: Claim["evidenceStrength"];
    privacyRisk: Claim["privacyRisk"];
    submitting: boolean;
    error: string;
  }
  const [manual, setManual] = useState<ManualFormState>({
    open: false,
    activityId: "",
    kind: "observation",
    statement: "",
    citationVersionId: "",
    citationQuote: "",
    measurementIds: [],
    evidenceStrength: "record",
    privacyRisk: "none",
    submitting: false,
    error: ""
  });

  const openManualForm = () => {
    // 选第一场 complete 活动
    const first = completeActivities[0]?.id ?? "";
    setManual((prev) => ({
      ...prev,
      open: true,
      activityId: prev.activityId || first,
      error: ""
    }));
  };

  const submitManualClaim = async () => {
    if (!manual.activityId || !manual.statement.trim() || !manual.citationVersionId || !manual.citationQuote.trim()) {
      setManual((p) => ({ ...p, error: "请填写陈述、选择证据并引用原文片段。" }));
      return;
    }
    setManual((p) => ({ ...p, submitting: true, error: "" }));
    try {
      await createManualClaim(localDb, projectId as string, manual.activityId, {
        kind: manual.kind,
        statement: manual.statement.trim().slice(0, 240),
        citations: [
          { evidenceVersionId: manual.citationVersionId, quote: manual.citationQuote.trim().slice(0, 300) }
        ],
        measurementIds: manual.measurementIds,
        evidenceStrength: manual.evidenceStrength,
        privacyRisk: manual.privacyRisk
      });
      show("已添加一条候选结论，请审核。");
      setManual({
        open: false,
        activityId: "",
        kind: "observation",
        statement: "",
        citationVersionId: "",
        citationQuote: "",
        measurementIds: [],
        evidenceStrength: "record",
        privacyRisk: "none",
        submitting: false,
        error: ""
      });
    } catch (err) {
      const msg = isDomainError(err)
        ? Object.values(err.fieldErrors)[0] ?? err.message
        : "保存失败，请重试";
      setManual((p) => ({ ...p, error: msg }));
    } finally {
      setManual((p) => ({ ...p, submitting: false }));
    }
  };

  // ---- 手动表单辅助：取指定活动的证据版本和 current 测量 ------------------
  const manualActivityEvidences = (() => {
    if (!vm) return [];
    const items = vm.evidenceItems.filter((i) => i.activityId === manual.activityId);
    const vIds = new Set(items.map((i) => i.currentVersionId));
    const versions = vm.evidenceVersions.filter((v) => vIds.has(v.id) && v.textContent);
    const itemMap = new Map(items.map((i) => [i.currentVersionId, i.sourceType]));
    return versions.map((v) => ({
      id: v.id,
      sourceType: itemMap.get(v.id) ?? "unknown",
      text: v.textContent ?? ""
    }));
  })();
  const manualActivityMeasurements = vm
    ? vm.measurements.filter(
        (m) => m.activityId === manual.activityId && m.status === "current"
      )
    : [];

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
  const aiClaimCount = claimViews.filter((claim) => claim.source === "ai").length;
  const defaultSelected =
    claimViews.find((claim) => claim.status === "pending")?.id ?? claimViews[0]?.id ?? "";
  const effectiveSelectedId = selectedId || defaultSelected;
  const selected = claimViews.find((claim) => claim.id === effectiveSelectedId);

  const hrefProject = isReal ? routes.project(projectId as string) : routes.demoProject();
  const hrefReport = isReal
    ? routes.projectReport(projectId as string)
    : routes.demoReport();

  // real 模式：只显示 complete 活动（才能有证据）；按日期倒序
  const completeActivities = isReal
    ? vm.activities.filter((a) => a.status === "complete").slice()
    : [];

  const handleExtract = async () => {
    // 未选活动时默认用第一场已完成活动，避免点击无反应
    const targetId = selectedActivityId || completeActivities[0]?.id || "";
    if (!targetId || extracting || !isReal) return;
    const activity = vm.activities.find((a) => a.id === targetId);
    if (!activity) return;
    if (!selectedActivityId) setSelectedActivityId(targetId);

    const items = vm.evidenceItems.filter((i) => i.activityId === activity.id);
    const versionIds = new Set(items.map((i) => i.currentVersionId));
    const versions = vm.evidenceVersions.filter((v) => versionIds.has(v.id));
    const measurements = vm.measurements.filter(
      (m) => m.activityId === activity.id && m.status === "current"
    );

    setExtracting(true);
    setStatusMessage("");
    try {
      const result = await extractClaims({
        db: localDb,
        projectId: projectId as string,
        project: vm.project,
        indicators: vm.indicators,
        activity,
        evidenceVersions: versions,
        evidenceItems: items,
        measurements
      });
      setStatusMessage(
        result.created > 0
          ? `整理了 ${result.created} 条候选结论，${result.durationMs}ms。${
              result.truncated ? "部分证据因长度被裁剪。" : ""
            }`
          : "AI 返回的候选全部未通过证据校验，请手动整理。"
      );
      if (result.warnings.length > 0) {
        show(result.warnings.slice(0, 2).join("；"));
      }
    } catch (err) {
      let msg = "整理失败，请重试";
      if (err instanceof AiError) {
        msg = hintFor(err.code);
      } else if (err instanceof DomainError) {
        msg = Object.values(err.fieldErrors)[0] ?? err.message;
      }
      setStatusMessage(msg);
      show(msg);
    } finally {
      setExtracting(false);
    }
  };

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

        {completeActivities.length > 0 ? (
          <div style={{ marginTop: 24 }}>
            <label className="small muted" htmlFor="aiAct">
              选一场已完成的活动，用 AI 整理候选结论
            </label>
            <div className="row-actions" style={{ marginTop: 8 }}>
              <select
                id="aiAct"
                className="btn btn-secondary"
                value={selectedActivityId || completeActivities[0]?.id || ""}
                onChange={(e) => setSelectedActivityId(e.target.value)}
              >
                {completeActivities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.date.slice(0, 10)} · {a.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary"
                disabled={extracting || !isAiConfigured}
                onClick={handleExtract}
                aria-describedby={!isAiConfigured ? "aiUnavailableHint" : undefined}
              >
                {extracting ? "整理中…" : "用 AI 整理候选结论"}
              </button>
            </div>
            {!isAiConfigured ? (
              <p id="aiUnavailableHint" className="small" style={{ marginTop: 8, color: "var(--warning)" }}>
                AI 暂不可用，请使用手动整理。本地构建（<span className="mono">npm run build:local</span>
                ）或部署时配置同源代理（<span className="mono">LLM_PROXY_URL</span>，密钥留在服务端）可启用。
              </p>
            ) : null}
            {statusMessage ? (
              <p className="small muted" style={{ marginTop: 8 }} role="status" aria-live="polite">
                {statusMessage}
              </p>
            ) : null}
          </div>
        ) : null}

        {completeActivities.length > 0 ? (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: 16 }}
            onClick={openManualForm}
          >
            手动添加候选结论
          </button>
        ) : null}

        <div className="row-actions" style={{ marginTop: 24 }}>
          <a href={routes.projectActivityNew(projectId as string)} className="btn btn-secondary">
            记录活动
          </a>
          <a href={hrefProject} className="btn btn-secondary">
            返回项目
          </a>
        </div>

        {manual.open && completeActivities.length > 0 ? (
          <section
            aria-label="手动创建候选结论"
            style={{ borderTop: "1px solid var(--line)", padding: "24px 0 32px", marginTop: 24 }}
          >
            <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 20 }}>手动创建候选结论</h2>

            <div className="row-actions" style={{ marginTop: 12, flexWrap: "wrap", gap: 12 }}>
              <label className="small muted">
                活动
                <select
                  className="btn btn-secondary btn-sm"
                  value={manual.activityId || completeActivities[0]?.id || ""}
                  onChange={(e) =>
                    setManual((p) => ({ ...p, activityId: e.target.value, citationVersionId: "" }))
                  }
                  style={{ marginLeft: 8 }}
                >
                  {completeActivities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.date.slice(0, 10)} · {a.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="small muted">
                类型
                <select
                  className="btn btn-secondary btn-sm"
                  value={manual.kind}
                  onChange={(e) => setManual((p) => ({ ...p, kind: e.target.value as Claim["kind"] }))}
                  style={{ marginLeft: 8 }}
                >
                  <option value="observation">观察</option>
                  <option value="feedback">反馈</option>
                  <option value="measured_outcome">测量成果</option>
                </select>
              </label>
              <label className="small muted">
                证据强度
                <select
                  className="btn btn-secondary btn-sm"
                  value={manual.evidenceStrength}
                  onChange={(e) =>
                    setManual((p) => ({
                      ...p,
                      evidenceStrength: e.target.value as Claim["evidenceStrength"]
                    }))
                  }
                  style={{ marginLeft: 8 }}
                >
                  <option value="verified">verified（多来源交叉）</option>
                  <option value="measured">measured（结构化测量）</option>
                  <option value="record">record（书面记录）</option>
                  <option value="testimony">testimony（证言）</option>
                </select>
              </label>
              <label className="small muted">
                隐私风险
                <select
                  className="btn btn-secondary btn-sm"
                  value={manual.privacyRisk}
                  onChange={(e) =>
                    setManual((p) => ({ ...p, privacyRisk: e.target.value as Claim["privacyRisk"] }))
                  }
                  style={{ marginLeft: 8 }}
                >
                  <option value="none">none</option>
                  <option value="low">low</option>
                  <option value="high">high</option>
                </select>
              </label>
            </div>

            <label className="small muted" style={{ display: "block", marginTop: 16 }}>
              陈述（≤240 字）
              <textarea
                value={manual.statement}
                onChange={(e) => setManual((p) => ({ ...p, statement: e.target.value }))}
                rows={3}
                maxLength={240}
                style={{ width: "100%", marginTop: 4 }}
              />
            </label>

            <label className="small muted" style={{ display: "block", marginTop: 12 }}>
              引用的证据版本
              <select
                className="btn btn-secondary btn-sm"
                value={manual.citationVersionId}
                onChange={(e) =>
                  setManual((p) => ({ ...p, citationVersionId: e.target.value, citationQuote: "" }))
                }
                style={{ width: "100%", marginTop: 4 }}
              >
                <option value="">-- 选一条 --</option>
                {manualActivityEvidences.map((e) => (
                  <option key={e.id} value={e.id}>
                    [{e.sourceType}] {e.text.slice(0, 40)}
                  </option>
                ))}
              </select>
            </label>

            <label className="small muted" style={{ display: "block", marginTop: 12 }}>
              引用原文片段（≤300 字，必须是证据的精确片段）
              <textarea
                value={manual.citationQuote}
                onChange={(e) => setManual((p) => ({ ...p, citationQuote: e.target.value }))}
                rows={2}
                maxLength={300}
                style={{ width: "100%", marginTop: 4 }}
              />
            </label>

            {manual.error ? (
              <div style={{ marginTop: 12 }}>
                <Notice tone="risk" className="small">
                  {manual.error}
                </Notice>
              </div>
            ) : null}

            <div className="row-actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={manual.submitting}
                onClick={submitManualClaim}
              >
                {manual.submitting ? "保存中…" : "保存候选结论"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  setManual((p) => ({
                    ...p,
                    open: false,
                    statement: "",
                    citationQuote: "",
                    citationVersionId: "",
                    measurementIds: [],
                    error: ""
                  }))
                }
              >
                取消
              </button>
            </div>
          </section>
        ) : null}

        {statusMessage ? (
          <p className={`small ${styles.reviewStatus}`} aria-live="polite" style={{ marginTop: 16 }}>
            {statusMessage}
          </p>
        ) : null}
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
        <div className="row-actions">
          {isReal && completeActivities.length > 0 ? (
            <select
              className="btn btn-secondary btn-sm"
              value={selectedActivityId || completeActivities[0]?.id || ""}
              onChange={(e) => setSelectedActivityId(e.target.value)}
              aria-label="选择活动"
              style={{ minWidth: 160 }}
            >
              {completeActivities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.date.slice(0, 10)} · {a.title}
                </option>
              ))}
            </select>
          ) : null}
          {isReal && completeActivities.length > 0 ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={extracting || !isAiConfigured}
              onClick={handleExtract}
              title={!isAiConfigured ? "AI 暂不可用，请使用手动整理" : undefined}
            >
              {extracting ? "整理中…" : "AI 整理候选"}
            </button>
          ) : null}
          <a href={hrefReport} className="btn btn-primary">
            生成公开成果卡
          </a>
        </div>
      </div>

      <div className={`${ui.notice} ${ui.noticeAi} ${styles.aiBand}`} role="status" aria-live="polite">
        <span>
          {isReal
            ? aiClaimCount > 0
              ? `AI 已整理 ${aiClaimCount} 条候选结论，每条候选都附有原文，最终是否采用由你决定。`
              : `共 ${claimViews.length} 条候选结论。每条候选都附有原文，最终是否采用由你决定。`
            : `AI 已整理 ${claimViews.length} 条候选结论。每条候选都附有原文，最终是否采用由你决定。`}
        </span>
        {isReal ? (
          <span className="row-actions">
            {statusMessage && !statusMessage.startsWith("整理了") ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={extracting}
                onClick={handleExtract}
              >
                重试
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={openManualForm}
            >
              手动添加候选结论
            </button>
          </span>
        ) : null}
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

      {manual.open && isReal ? (
        <section
          className={styles.manualForm}
          aria-label="手动创建候选结论"
          style={{
            borderTop: "1px solid var(--line)",
            padding: "24px 0 32px",
            marginTop: 24
          }}
        >
          <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 20 }}>手动创建候选结论</h2>

          <div className="row-actions" style={{ marginTop: 12, flexWrap: "wrap", gap: 12 }}>
            <label className="small muted">
              活动
              <select
                className="btn btn-secondary btn-sm"
                value={manual.activityId}
                onChange={(e) =>
                  setManual((p) => ({
                    ...p,
                    activityId: e.target.value,
                    citationVersionId: ""
                  }))
                }
                style={{ marginLeft: 8 }}
              >
                {completeActivities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.date.slice(0, 10)} · {a.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="small muted">
              类型
              <select
                className="btn btn-secondary btn-sm"
                value={manual.kind}
                onChange={(e) =>
                  setManual((p) => ({
                    ...p,
                    kind: e.target.value as Claim["kind"]
                  }))
                }
                style={{ marginLeft: 8 }}
              >
                <option value="observation">观察</option>
                <option value="feedback">反馈</option>
                <option value="measured_outcome">测量成果</option>
              </select>
            </label>

            <label className="small muted">
              证据强度
              <select
                className="btn btn-secondary btn-sm"
                value={manual.evidenceStrength}
                onChange={(e) =>
                  setManual((p) => ({
                    ...p,
                    evidenceStrength: e.target.value as Claim["evidenceStrength"]
                  }))
                }
                style={{ marginLeft: 8 }}
              >
                <option value="verified">verified（多来源交叉）</option>
                <option value="measured">measured（结构化测量）</option>
                <option value="record">record（书面记录）</option>
                <option value="testimony">testimony（证言）</option>
              </select>
            </label>

            <label className="small muted">
              隐私风险
              <select
                className="btn btn-secondary btn-sm"
                value={manual.privacyRisk}
                onChange={(e) =>
                  setManual((p) => ({
                    ...p,
                    privacyRisk: e.target.value as Claim["privacyRisk"]
                  }))
                }
                style={{ marginLeft: 8 }}
              >
                <option value="none">none</option>
                <option value="low">low</option>
                <option value="high">high</option>
              </select>
            </label>
          </div>

          <label className="small muted" style={{ display: "block", marginTop: 16 }}>
            陈述（≤240 字）
            <textarea
              value={manual.statement}
              onChange={(e) => setManual((p) => ({ ...p, statement: e.target.value }))}
              rows={3}
              maxLength={240}
              style={{ width: "100%", marginTop: 4 }}
            />
          </label>

          <div className="row-actions" style={{ marginTop: 12, flexWrap: "wrap", gap: 12 }}>
            <label className="small muted">
              引用的证据版本
              <select
                className="btn btn-secondary btn-sm"
                value={manual.citationVersionId}
                onChange={(e) =>
                  setManual((p) => ({
                    ...p,
                    citationVersionId: e.target.value,
                    citationQuote: ""
                  }))
                }
                style={{ marginLeft: 8, minWidth: 220 }}
              >
                <option value="">-- 选一条 --</option>
                {manualActivityEvidences.map((e) => (
                  <option key={e.id} value={e.id}>
                    [{e.sourceType}] {e.text.slice(0, 40)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="small muted" style={{ display: "block", marginTop: 12 }}>
            引用原文片段（≤300 字，必须是证据的精确片段）
            <textarea
              value={manual.citationQuote}
              onChange={(e) => setManual((p) => ({ ...p, citationQuote: e.target.value }))}
              rows={2}
              maxLength={300}
              style={{ width: "100%", marginTop: 4 }}
              placeholder={
                manual.citationVersionId
                  ? manualActivityEvidences.find((e) => e.id === manual.citationVersionId)?.text.slice(0, 120) ?? ""
                  : "选中证据后可粘贴原文片段"
              }
            />
          </label>

          {manual.kind === "measured_outcome" && manualActivityMeasurements.length > 0 ? (
            <div style={{ marginTop: 12 }}>
              <p className="small muted" style={{ marginBottom: 4 }}>关联测量：</p>
              {manualActivityMeasurements.map((m) => (
                <label
                  key={m.id}
                  className="small"
                  style={{ marginRight: 16 }}
                >
                  <input
                    type="checkbox"
                    checked={manual.measurementIds.includes(m.id)}
                    onChange={(e) =>
                      setManual((p) => ({
                        ...p,
                        measurementIds: e.target.checked
                          ? [...p.measurementIds, m.id]
                          : p.measurementIds.filter((x) => x !== m.id)
                      }))
                    }
                  />{" "}
                  {m.id.slice(0, 8)}… value={m.value ?? `${m.numerator}/${m.denominator}`}
                </label>
              ))}
            </div>
          ) : null}

          {manual.error ? (
            <div style={{ marginTop: 12 }}>
              <Notice tone="risk" className={`small ${styles.note}`}>
                {manual.error}
              </Notice>
            </div>
          ) : null}

          <div className="row-actions" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={manual.submitting}
              onClick={submitManualClaim}
            >
              {manual.submitting ? "保存中…" : "保存候选结论"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                setManual((p) => ({
                  ...p,
                  open: false,
                  statement: "",
                  citationQuote: "",
                  citationVersionId: "",
                  measurementIds: [],
                  error: ""
                }))
              }
            >
              取消
            </button>
          </div>
        </section>
      ) : null}

      <Toast message={toast} />
    </main>
  );
}

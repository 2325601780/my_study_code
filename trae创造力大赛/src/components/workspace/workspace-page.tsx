import { useState } from "react";
import { useProjects } from "@/hooks/use-projects";
import { createProject, type NewProjectInput } from "@/data/repositories/project-repository";
import { localDb } from "@/data/db";
import { isDomainError } from "@/domain/errors";
import { formatDotDate, formatShortDate } from "@/lib/dates";
import { routes } from "@/lib/routes";
import ui from "@/components/ui/ui.module.css";
import { Toast, useToast } from "@/components/ui/primitives";
import styles from "./workspace-page.module.css";

interface FormState {
  name: string;
  organizationName: string;
  problem: string;
  goal: string;
  changeHypothesis: string;
  beneficiaryGroup: string;
  startDate: string;
  endDate: string;
}

function shanghaiDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
}

const emptyForm = (): FormState => ({
  name: "",
  organizationName: "",
  problem: "",
  goal: "",
  changeHypothesis: "",
  beneficiaryGroup: "",
  startDate: shanghaiDate(),
  endDate: shanghaiDate(90)
});

export function WorkspacePage() {
  const projects = useProjects(localDb);
  const { message, show } = useToast();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    const input: NewProjectInput = {
      name: form.name.trim(),
      organizationName: form.organizationName.trim(),
      problem: form.problem.trim(),
      goal: form.goal.trim(),
      changeHypothesis: form.changeHypothesis.trim(),
      beneficiaryGroup: form.beneficiaryGroup.trim(),
      startDate: `${form.startDate}T00:00:00.000Z`,
      endDate: `${form.endDate}T00:00:00.000Z`
    };
    try {
      await createProject(localDb, input);
      setCreating(false);
      setForm(emptyForm());
      show("项目已创建，保存在本机");
    } catch (error) {
      if (isDomainError(error)) {
        setErrors(error.fieldErrors);
      } else {
        show("创建失败，请重试");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="wrap">
      <div className={ui.pageHead}>
        <div>
          <h1>我的项目</h1>
          <p>只保存在这台设备，不自动同步。</p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCreating(true);
              setErrors({});
            }}
          >
            创建项目
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => show("备份与导入将在后续阶段支持")}
          >
            导入备份
          </button>
        </div>
      </div>

      <div className={styles.boundary}>
        <svg className={styles.lock} viewBox="0 0 14 14" aria-hidden="true">
          <rect x="2" y="6" width="10" height="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4.5 6 V4 a2.5 2.5 0 0 1 5 0 V6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span>
          <b className={styles.strong}>本机数据</b> · 备份可以恢复项目和图片
        </span>
        <button
          type="button"
          className="btn-text small"
          onClick={() => show("备份与导入将在后续阶段支持")}
        >
          立即备份
        </button>
      </div>

      {creating ? (
        <form className={styles.form} onSubmit={submit} aria-label="创建项目">
          <div className={styles.formRow}>
            <label className={styles.formField}>
              <span>项目名称</span>
              <input
                type="text"
                value={form.name}
                maxLength={80}
                onChange={(e) => update("name", e.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "err-name" : undefined}
                autoFocus
              />
              {errors.name ? (
                <small id="err-name" className={styles.formError}>
                  {errors.name}
                </small>
              ) : null}
            </label>
            <label className={styles.formField}>
              <span>机构 / 团队名称</span>
              <input
                type="text"
                value={form.organizationName}
                maxLength={80}
                onChange={(e) => update("organizationName", e.target.value)}
                aria-invalid={Boolean(errors.organizationName)}
                aria-describedby={errors.organizationName ? "err-org" : undefined}
              />
              {errors.organizationName ? (
                <small id="err-org" className={styles.formError}>
                  {errors.organizationName}
                </small>
              ) : null}
            </label>
          </div>

          <label className={styles.formField}>
            <span>要解决的问题</span>
            <textarea
              value={form.problem}
              maxLength={1000}
              rows={2}
              onChange={(e) => update("problem", e.target.value)}
              aria-invalid={Boolean(errors.problem)}
              aria-describedby={errors.problem ? "err-problem" : undefined}
            />
            {errors.problem ? (
              <small id="err-problem" className={styles.formError}>
                {errors.problem}
              </small>
            ) : null}
          </label>

          <label className={styles.formField}>
            <span>目标</span>
            <textarea
              value={form.goal}
              maxLength={1000}
              rows={2}
              onChange={(e) => update("goal", e.target.value)}
              aria-invalid={Boolean(errors.goal)}
              aria-describedby={errors.goal ? "err-goal" : undefined}
            />
            {errors.goal ? (
              <small id="err-goal" className={styles.formError}>
                {errors.goal}
              </small>
            ) : null}
          </label>

          <div className={styles.formRow}>
            <label className={styles.formField}>
              <span>改变假设</span>
              <input
                type="text"
                value={form.changeHypothesis}
                maxLength={500}
                onChange={(e) => update("changeHypothesis", e.target.value)}
                aria-invalid={Boolean(errors.changeHypothesis)}
                aria-describedby={errors.changeHypothesis ? "err-hyp" : undefined}
              />
              {errors.changeHypothesis ? (
                <small id="err-hyp" className={styles.formError}>
                  {errors.changeHypothesis}
                </small>
              ) : null}
            </label>
            <label className={styles.formField}>
              <span>服务对象</span>
              <input
                type="text"
                value={form.beneficiaryGroup}
                maxLength={200}
                onChange={(e) => update("beneficiaryGroup", e.target.value)}
                aria-invalid={Boolean(errors.beneficiaryGroup)}
                aria-describedby={errors.beneficiaryGroup ? "err-ben" : undefined}
              />
              {errors.beneficiaryGroup ? (
                <small id="err-ben" className={styles.formError}>
                  {errors.beneficiaryGroup}
                </small>
              ) : null}
            </label>
          </div>

          <div className={styles.formRow}>
            <label className={styles.formField}>
              <span>开始日期</span>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => update("startDate", e.target.value)}
                aria-invalid={Boolean(errors.startDate)}
              />
            </label>
            <label className={styles.formField}>
              <span>结束日期</span>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => update("endDate", e.target.value)}
                aria-invalid={Boolean(errors.endDate)}
              />
            </label>
          </div>

          <div className={`row-actions ${styles.formActions}`}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "保存中…" : "创建项目"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setCreating(false);
                setErrors({});
              }}
            >
              取消
            </button>
          </div>
        </form>
      ) : null}

      {projects === undefined ? (
        <p className="muted" style={{ padding: "48px 0" }}>
          正在读取本机项目…
        </p>
      ) : projects.length === 0 ? (
        <div className={styles.empty}>
          <h3 className={styles.emptyTitle}>还没有项目</h3>
          <p className={styles.emptyHint}>
            创建第一个项目，把活动材料整理成可追溯的成效报告。数据只保存在这台设备，不上传。
          </p>
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setCreating(true);
                setErrors({});
              }}
            >
              创建第一个项目
            </button>
            <a href="#/demo" className="btn btn-secondary">
              先看合成示例
            </a>
          </div>
        </div>
      ) : (
        <div className={styles.projList}>
          {projects.map((project) => (
            <div className={styles.pRow} key={project.id}>
              <div>
                <h3 className={styles.pTitle}>{project.name}</h3>
                <div className={styles.pSub}>
                  {project.organizationName} · {formatDotDate(project.startDate)} –{" "}
                  {formatDotDate(project.endDate)} · 最近更新 {formatShortDate(project.updatedAt)}
                </div>
              </div>
              <div>
                <span className={`${ui.tag} ${ui.tagGhost}`}>本机项目</span>
              </div>
              <a href={routes.project(project.id)} className="btn btn-secondary btn-sm">
                打开项目
              </a>
            </div>
          ))}
        </div>
      )}

      <div className={styles.backup}>
        <div>
          <p>
            <b>把本机数据带走</b>
          </p>
          <p className={styles.backupNote}>导出项目和图片。更换浏览器前先备份。</p>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => show("备份与导入将在后续阶段支持")}
          >
            导出备份
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => show("备份与导入将在后续阶段支持")}
          >
            导入备份
          </button>
        </div>
      </div>

      <Toast message={message} />
    </main>
  );
}

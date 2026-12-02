import { useState, useRef } from "react";
import { useProjects } from "@/hooks/use-projects";
import { createProject, type NewProjectInput } from "@/data/repositories/project-repository";
import {
  exportBackup,
  importBackup,
  wipeWorkspace,
  backupFileName
} from "@/data/repositories/backup-repository";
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

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [wiping, setWiping] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await exportBackup(localDb);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = backupFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      show("备份已导出");
    } catch (err) {
      show("导出失败：" + (err as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const manifest = await importBackup(localDb, file);
      const total = Object.values(manifest.counts).reduce((a, b) => a + b, 0);
      show(`已恢复：共 ${total} 条记录（导出于 ${manifest.exportedAt}）`);
    } catch (err) {
      show("导入失败：" + (err as Error).message);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleWipe = async () => {
    const first = window.confirm("将清空所有项目、活动、证据和图片。此操作不可撤销。\n\n继续？");
    if (!first) return;
    const second = window.prompt('请输入 "清空" 确认操作：');
    if (second !== "清空") return;
    setWiping(true);
    try {
      await wipeWorkspace(localDb, true);
      show("本机数据已清空");
    } catch (err) {
      show("清空失败：" + (err as Error).message);
    } finally {
      setWiping(false);
    }
  };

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
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            {importing ? "恢复中…" : "导入备份"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
            }}
          />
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
          onClick={handleExport}
          disabled={exporting}
        >
          {exporting ? "导出中…" : "立即备份"}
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
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? "导出中…" : "导出备份"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            {importing ? "恢复中…" : "导入备份"}
          </button>
          <button
            type="button"
            className="btn-text small"
            style={{ color: "#a02020" }}
            onClick={handleWipe}
            disabled={wiping}
          >
            {wiping ? "清空中…" : "清空本机数据"}
          </button>
        </div>
      </div>

      <Toast message={message} />
    </main>
  );
}

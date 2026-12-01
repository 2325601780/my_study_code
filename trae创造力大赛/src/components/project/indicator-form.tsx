import { useState } from "react";
import type { Indicator } from "@/domain/schemas";
import { localDb } from "@/data/db";
import {
  createIndicator,
  updateIndicator,
  type NewIndicatorInput
} from "@/data/repositories/indicator-repository";
import { isDomainError } from "@/domain/errors";
import { Toast, useToast } from "@/components/ui/primitives";
import formCss from "@/components/ui/form.module.css";
import {
  emptyIndicatorForm,
  indicatorToForm,
  toIndicatorInput,
  type IndicatorFormState
} from "./form-mappers";

const LEVEL_OPTIONS: { value: Indicator["level"]; label: string }[] = [
  { value: "output", label: "产出" },
  { value: "outcome", label: "成效" },
  { value: "impact", label: "影响" }
];

const AGG_OPTIONS: { value: Indicator["aggregation"]; label: string; hint: string }[] = [
  { value: "cumulative", label: "累计求和", hint: "各活动数值相加" },
  { value: "latest", label: "取最新", hint: "按活动日期取最新一次" },
  { value: "ratio", label: "比例", hint: "汇总分子 ÷ 汇总分母，显示百分数" }
];

interface Props {
  projectId: string;
  mode: "create" | "edit";
  indicator?: Indicator;
  onSaved: () => void;
  onCancel: () => void;
}

export function IndicatorForm({ projectId, mode, indicator, onSaved, onCancel }: Props) {
  const [form, setForm] = useState<IndicatorFormState>(() =>
    mode === "edit" && indicator ? indicatorToForm(indicator) : emptyIndicatorForm()
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const { message: toast, show } = useToast();

  const update = <K extends keyof IndicatorFormState>(key: K, value: IndicatorFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async () => {
    const result = toIndicatorInput(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      const input: NewIndicatorInput = result.input;
      if (mode === "edit" && indicator) {
        await updateIndicator(localDb, projectId, indicator.id, input);
        show("指标已更新");
      } else {
        await createIndicator(localDb, projectId, input);
        show("指标已添加");
      }
      onSaved();
    } catch (error) {
      if (isDomainError(error)) {
        setErrors(error.fieldErrors);
      } else {
        show("保存失败，请重试");
      }
    } finally {
      setSaving(false);
    }
  };

  const selectedAgg = AGG_OPTIONS.find((o) => o.value === form.aggregation);

  return (
    <div className={formCss.form} role="group" aria-label={mode === "edit" ? "编辑指标" : "添加指标"}>
      <div className={formCss.formField}>
        <label htmlFor="indName">指标名称</label>
        <input
          id="indName"
          value={form.name}
          maxLength={80}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "indNameErr" : undefined}
          onChange={(e) => update("name", e.target.value)}
        />
        {errors.name ? (
          <span className={formCss.formError} id="indNameErr">
            {errors.name}
          </span>
        ) : null}
      </div>

      <div className={formCss.formRow}>
        <div className={formCss.formField}>
          <label htmlFor="indLevel">层级</label>
          <select
            id="indLevel"
            value={form.level}
            onChange={(e) => update("level", e.target.value as Indicator["level"])}
          >
            {LEVEL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className={formCss.formField}>
          <label htmlFor="indAgg">聚合方式</label>
          <select
            id="indAgg"
            value={form.aggregation}
            onChange={(e) => update("aggregation", e.target.value as Indicator["aggregation"])}
          >
            {AGG_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {selectedAgg ? <span className={formCss.hint}>{selectedAgg.hint}</span> : null}
        </div>
      </div>

      <div className={formCss.formRow}>
        <div className={formCss.formField}>
          <label htmlFor="indUnit">单位</label>
          <input
            id="indUnit"
            value={form.unit}
            maxLength={20}
            aria-invalid={Boolean(errors.unit)}
            aria-describedby={errors.unit ? "indUnitErr" : undefined}
            onChange={(e) => update("unit", e.target.value)}
          />
          {errors.unit ? (
            <span className={formCss.formError} id="indUnitErr">
              {errors.unit}
            </span>
          ) : null}
        </div>
        <div className={formCss.formField}>
          <label htmlFor="indTarget">目标值</label>
          <input
            id="indTarget"
            type="number"
            inputMode="decimal"
            value={form.targetValue}
            aria-invalid={Boolean(errors.targetValue)}
            aria-describedby={errors.targetValue ? "indTargetErr" : undefined}
            onChange={(e) => update("targetValue", e.target.value)}
          />
          {errors.targetValue ? (
            <span className={formCss.formError} id="indTargetErr">
              {errors.targetValue}
            </span>
          ) : null}
        </div>
      </div>

      <div className={formCss.formField}>
        <label htmlFor="indBaseline">基线值（可选）</label>
        <input
          id="indBaseline"
          type="number"
          inputMode="decimal"
          value={form.baselineValue}
          aria-invalid={Boolean(errors.baselineValue)}
          aria-describedby={errors.baselineValue ? "indBaselineErr" : undefined}
          onChange={(e) => update("baselineValue", e.target.value)}
        />
        {errors.baselineValue ? (
          <span className={formCss.formError} id="indBaselineErr">
            {errors.baselineValue}
          </span>
        ) : null}
      </div>

      <div className={formCss.formField}>
        <label htmlFor="indMethod">测量方法说明</label>
        <textarea
          id="indMethod"
          rows={2}
          value={form.methodNote}
          maxLength={500}
          onChange={(e) => update("methodNote", e.target.value)}
        />
      </div>

      <label className={formCss.checkRow} style={{ borderBottom: "none", padding: 0 }}>
        <input
          type="checkbox"
          checked={form.required}
          onChange={(e) => update("required", e.target.checked)}
        />
        <span className={formCss.checkLabel}>
          <span>必填指标</span>
          <span className={formCss.checkMeta}>报告前必须有测量数据</span>
        </span>
      </label>

      <div className={`row-actions ${formCss.formActions}`}>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          取消
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
          {saving ? "保存中…" : mode === "edit" ? "保存修改" : "添加指标"}
        </button>
      </div>
      <Toast message={toast} />
    </div>
  );
}

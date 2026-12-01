import { useMemo, useState } from "react";
import type { Activity, EvidenceItem, EvidenceVersion, Indicator, Measurement } from "@/domain/schemas";
import { localDb } from "@/data/db";
import {
  createMeasurement,
  updateMeasurement,
  type MeasurementPatch,
  type NewMeasurementInput
} from "@/data/repositories/measurement-repository";
import { isDomainError } from "@/domain/errors";
import { Toast, useToast } from "@/components/ui/primitives";
import formCss from "@/components/ui/form.module.css";
import {
  emptyMeasurementForm,
  measurementToForm,
  toMeasurementInput,
  type MeasurementFormState
} from "./form-mappers";

function privacyLabel(risk: "none" | "low" | "high"): string {
  if (risk === "high") return "高隐私风险";
  if (risk === "low") return "低隐私风险";
  return "无隐私风险";
}

interface Props {
  projectId: string;
  indicator: Indicator;
  activities: Activity[];
  evidenceItems: EvidenceItem[];
  evidenceVersions: EvidenceVersion[];
  measurements: Measurement[];
  onSaved: () => void;
  onCancel: () => void;
}

export function MeasurementForm({
  projectId,
  indicator,
  activities,
  evidenceItems,
  evidenceVersions,
  measurements,
  onSaved,
  onCancel
}: Props) {
  const [form, setForm] = useState<MeasurementFormState>(emptyMeasurementForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const { message: toast, show } = useToast();

  const itemByEvidence = useMemo(() => {
    const map = new Map<string, EvidenceItem>();
    for (const item of evidenceItems) {
      map.set(item.id, item);
    }
    return map;
  }, [evidenceItems]);

  const versionsForActivity = useMemo(
    () =>
      evidenceVersions.filter(
        (v) => itemByEvidence.get(v.evidenceId)?.activityId === form.activityId
      ),
    [evidenceVersions, itemByEvidence, form.activityId]
  );

  const existingForSelected = form.activityId
    ? measurements.find(
        (m) =>
          m.indicatorId === indicator.id &&
          m.activityId === form.activityId &&
          m.status === "current"
      )
    : undefined;

  const update = <K extends keyof MeasurementFormState>(
    key: K,
    value: MeasurementFormState[K]
  ) => {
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

  const handleActivityChange = (activityId: string) => {
    if (!activityId) {
      setForm(emptyMeasurementForm());
      setErrors({});
      return;
    }
    const existing = measurements.find(
      (m) =>
        m.indicatorId === indicator.id &&
        m.activityId === activityId &&
        m.status === "current"
    );
    setForm(existing ? measurementToForm(existing) : { ...emptyMeasurementForm(), activityId });
    setErrors({});
  };

  const toggleEvidence = (versionId: string, checked: boolean) => {
    setForm((prev) => {
      const set = new Set(prev.evidenceVersionIds);
      if (checked) {
        set.add(versionId);
      } else {
        set.delete(versionId);
      }
      return { ...prev, evidenceVersionIds: [...set] };
    });
  };

  const handleSubmit = async () => {
    const result = toMeasurementInput(form, indicator.id, indicator.aggregation);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      const input: NewMeasurementInput = result.input;
      if (existingForSelected) {
        const patch: MeasurementPatch = {
          value: input.value,
          numerator: input.numerator,
          denominator: input.denominator,
          sampleSize: input.sampleSize,
          methodNote: input.methodNote,
          evidenceVersionIds: input.evidenceVersionIds
        };
        await updateMeasurement(localDb, projectId, existingForSelected.id, patch);
        show("测量已更新（已保存为新版本）");
      } else {
        await createMeasurement(localDb, projectId, input);
        show("测量已记录");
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

  const isRatio = indicator.aggregation === "ratio";

  return (
    <div
      className={formCss.form}
      role="group"
      aria-label={`记录「${indicator.name}」测量`}
    >
      <div className={formCss.formField}>
        <label htmlFor="mActivity">选择活动</label>
        <select
          id="mActivity"
          value={form.activityId}
          aria-invalid={Boolean(errors.activityId)}
          aria-describedby={errors.activityId ? "mActivityErr" : undefined}
          onChange={(e) => handleActivityChange(e.target.value)}
        >
          <option value="">请选择已完成的活动</option>
          {activities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.date} · {a.title}
            </option>
          ))}
        </select>
        {errors.activityId ? (
          <span className={formCss.formError} id="mActivityErr">
            {errors.activityId}
          </span>
        ) : null}
        {activities.length === 0 ? (
          <span className={formCss.hint}>该项目还没有已完成的活动，请先在活动录入中完成记录。</span>
        ) : null}
      </div>

      {form.activityId ? (
        <>
          {isRatio ? (
            <div className={formCss.formRow}>
              <div className={formCss.formField}>
                <label htmlFor="mNum">分子</label>
                <input
                  id="mNum"
                  type="number"
                  inputMode="decimal"
                  value={form.numerator}
                  aria-invalid={Boolean(errors.numerator)}
                  aria-describedby={errors.numerator ? "mNumErr" : undefined}
                  onChange={(e) => update("numerator", e.target.value)}
                />
                {errors.numerator ? (
                  <span className={formCss.formError} id="mNumErr">
                    {errors.numerator}
                  </span>
                ) : null}
              </div>
              <div className={formCss.formField}>
                <label htmlFor="mDen">分母</label>
                <input
                  id="mDen"
                  type="number"
                  inputMode="decimal"
                  value={form.denominator}
                  aria-invalid={Boolean(errors.denominator)}
                  aria-describedby={errors.denominator ? "mDenErr" : undefined}
                  onChange={(e) => update("denominator", e.target.value)}
                />
                {errors.denominator ? (
                  <span className={formCss.formError} id="mDenErr">
                    {errors.denominator}
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <div className={formCss.formField}>
              <label htmlFor="mValue">
                测量值（单位：{indicator.unit}）
              </label>
              <input
                id="mValue"
                type="number"
                inputMode="decimal"
                value={form.value}
                aria-invalid={Boolean(errors.value)}
                aria-describedby={errors.value ? "mValueErr" : undefined}
                onChange={(e) => update("value", e.target.value)}
              />
              {errors.value ? (
                <span className={formCss.formError} id="mValueErr">
                  {errors.value}
                </span>
              ) : null}
            </div>
          )}

          <div className={formCss.formField}>
            <label htmlFor="mSample">样本量（可选）</label>
            <input
              id="mSample"
              type="number"
              inputMode="numeric"
              value={form.sampleSize}
              aria-invalid={Boolean(errors.sampleSize)}
              aria-describedby={errors.sampleSize ? "mSampleErr" : undefined}
              onChange={(e) => update("sampleSize", e.target.value)}
            />
            {errors.sampleSize ? (
              <span className={formCss.formError} id="mSampleErr">
                {errors.sampleSize}
              </span>
            ) : null}
          </div>

          <div className={formCss.formField}>
            <label htmlFor="mNote">测量方法说明</label>
            <textarea
              id="mNote"
              rows={2}
              maxLength={500}
              value={form.methodNote}
              onChange={(e) => update("methodNote", e.target.value)}
            />
          </div>

          <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
            <legend style={{ fontSize: 14, fontWeight: 500, padding: 0 }}>
              来源证据（可多选，用于追溯）
            </legend>
            {versionsForActivity.length === 0 ? (
              <span className={formCss.hint}>该活动暂无可引用的证据版本。</span>
            ) : (
              versionsForActivity.map((v) => {
                const item = itemByEvidence.get(v.evidenceId);
                const checked = form.evidenceVersionIds.includes(v.id);
                return (
                  <label key={v.id} className={formCss.checkRow}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleEvidence(v.id, e.target.checked)}
                    />
                    <span className={formCss.checkLabel}>
                      <span>{item?.label ?? "未命名证据"}</span>
                      <span className={formCss.checkMeta}>
                        版本 v{v.version} · {privacyLabel(v.privacyRisk)}
                      </span>
                    </span>
                  </label>
                );
              })
            )}
          </fieldset>
        </>
      ) : null}

      <div className={`row-actions ${formCss.formActions}`}>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          取消
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={saving || !form.activityId}
        >
          {saving ? "保存中…" : existingForSelected ? "更新测量" : "记录测量"}
        </button>
      </div>
      <Toast message={toast} />
    </div>
  );
}

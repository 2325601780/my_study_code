import type { Indicator, Measurement } from "@/domain/schemas";
import type { NewIndicatorInput } from "@/data/repositories/indicator-repository";
import type { NewMeasurementInput } from "@/data/repositories/measurement-repository";

/**
 * 表单状态用字符串承载数字输入（HTML input 的返回值），提交时统一映射为领域输入。
 * 单一映射层：默认值、数值解析、ratio 值计算、空值语义都集中在这里，组件不直接序列化 UI 状态。
 */

export type IndicatorLevel = Indicator["level"];
export type IndicatorAggregation = Indicator["aggregation"];

export interface IndicatorFormState {
  name: string;
  level: IndicatorLevel;
  aggregation: IndicatorAggregation;
  unit: string;
  targetValue: string;
  baselineValue: string;
  required: boolean;
  methodNote: string;
}

export interface MeasurementFormState {
  activityId: string;
  value: string;
  numerator: string;
  denominator: string;
  sampleSize: string;
  methodNote: string;
  evidenceVersionIds: string[];
}

export type MapperResult<T> =
  | { ok: true; input: T }
  | { ok: false; errors: Record<string, string> };

function parseNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function emptyIndicatorForm(): IndicatorFormState {
  return {
    name: "",
    level: "outcome",
    aggregation: "cumulative",
    unit: "人",
    targetValue: "",
    baselineValue: "",
    required: true,
    methodNote: ""
  };
}

export function indicatorToForm(indicator: Indicator): IndicatorFormState {
  return {
    name: indicator.name,
    level: indicator.level,
    aggregation: indicator.aggregation,
    unit: indicator.unit,
    targetValue: String(indicator.targetValue),
    baselineValue: indicator.baselineValue === undefined ? "" : String(indicator.baselineValue),
    required: indicator.required,
    methodNote: indicator.methodNote
  };
}

export function toIndicatorInput(form: IndicatorFormState): MapperResult<NewIndicatorInput> {
  const errors: Record<string, string> = {};

  const name = form.name.trim();
  if (!name) {
    errors.name = "请填写指标名称";
  }

  const unit = form.unit.trim();
  if (!unit) {
    errors.unit = "请填写单位";
  }

  const targetValue = parseNumber(form.targetValue);
  if (targetValue === null) {
    errors.targetValue = "请填写目标值";
  } else if (targetValue < 0) {
    errors.targetValue = "目标值不能为负";
  }

  let baselineValue: number | undefined;
  if (form.baselineValue.trim() !== "") {
    const parsed = parseNumber(form.baselineValue);
    if (parsed === null) {
      errors.baselineValue = "基线值必须是数字";
    } else {
      baselineValue = parsed;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    input: {
      name,
      level: form.level,
      aggregation: form.aggregation,
      unit,
      targetValue: targetValue as number,
      baselineValue,
      required: form.required,
      methodNote: form.methodNote
    }
  };
}

export function emptyMeasurementForm(): MeasurementFormState {
  return {
    activityId: "",
    value: "",
    numerator: "",
    denominator: "",
    sampleSize: "",
    methodNote: "",
    evidenceVersionIds: []
  };
}

export function measurementToForm(measurement: Measurement): MeasurementFormState {
  return {
    activityId: measurement.activityId,
    value: String(measurement.value),
    numerator: measurement.numerator === undefined ? "" : String(measurement.numerator),
    denominator: measurement.denominator === undefined ? "" : String(measurement.denominator),
    sampleSize: measurement.sampleSize === undefined ? "" : String(measurement.sampleSize),
    methodNote: measurement.methodNote,
    evidenceVersionIds: [...measurement.evidenceVersionIds]
  };
}

/**
 * 映射测量表单为领域输入。
 * - ratio：由分子/分母计算 value，分母不能为 0；
 * - cumulative / latest：value 直接填写，分子分母留空；
 * - 样本量为空表示未记录。
 */
export function toMeasurementInput(
  form: MeasurementFormState,
  indicatorId: string,
  aggregation: IndicatorAggregation
): MapperResult<NewMeasurementInput> {
  const errors: Record<string, string> = {};

  if (!form.activityId) {
    errors.activityId = "请选择活动";
  }

  let value = 0;
  let numerator: number | undefined;
  let denominator: number | undefined;

  if (aggregation === "ratio") {
    const num = parseNumber(form.numerator);
    const den = parseNumber(form.denominator);
    if (num === null || num < 0) {
      errors.numerator = "请填写非负分子";
    } else {
      numerator = num;
    }
    if (den === null || den < 0) {
      errors.denominator = "请填写非负分母";
    } else if (den === 0) {
      errors.denominator = "分母不能为 0";
    } else {
      denominator = den;
    }
    if (numerator !== undefined && denominator !== undefined && denominator > 0) {
      value = numerator / denominator;
    } else {
      value = 0; // 占位，有错误时不会返回 input
    }
  } else {
    const parsed = parseNumber(form.value);
    if (parsed === null) {
      errors.value = "请填写测量值";
    } else if (parsed < 0) {
      errors.value = "测量值不能为负";
    } else {
      value = parsed;
    }
  }

  let sampleSize: number | undefined;
  if (form.sampleSize.trim() !== "") {
    const parsed = parseNumber(form.sampleSize);
    if (parsed === null || parsed < 0 || !Number.isInteger(parsed)) {
      errors.sampleSize = "样本量必须是非负整数";
    } else {
      sampleSize = parsed;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    input: {
      indicatorId,
      activityId: form.activityId,
      value,
      numerator,
      denominator,
      sampleSize,
      methodNote: form.methodNote,
      evidenceVersionIds: [...form.evidenceVersionIds]
    }
  };
}

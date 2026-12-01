import { describe, expect, it } from "vitest";
import {
  emptyIndicatorForm,
  emptyMeasurementForm,
  indicatorToForm,
  measurementToForm,
  toIndicatorInput,
  toMeasurementInput,
  type IndicatorFormState,
  type MeasurementFormState
} from "../../src/components/project/form-mappers";
import type { Indicator, Measurement } from "../../src/domain/schemas";

const INDICATOR_ID = "11111111-1111-1111-1111-111111111111";
const ACTIVITY_ID = "22222222-2222-2222-2222-222222222222";

function baseIndicatorForm(overrides: Partial<IndicatorFormState> = {}): IndicatorFormState {
  return {
    name: "服务人次",
    level: "output",
    aggregation: "cumulative",
    unit: "人",
    targetValue: "100",
    baselineValue: "",
    required: true,
    methodNote: "",
    ...overrides
  };
}

function baseMeasurementForm(overrides: Partial<MeasurementFormState> = {}): MeasurementFormState {
  return {
    activityId: ACTIVITY_ID,
    value: "12",
    numerator: "",
    denominator: "",
    sampleSize: "",
    methodNote: "",
    evidenceVersionIds: [],
    ...overrides
  };
}

describe("toIndicatorInput", () => {
  it("映射有效表单并保留默认值", () => {
    const result = toIndicatorInput(baseIndicatorForm());
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("expected ok");
    }
    expect(result.input).toEqual({
      name: "服务人次",
      level: "output",
      aggregation: "cumulative",
      unit: "人",
      targetValue: 100,
      baselineValue: undefined,
      required: true,
      methodNote: ""
    });
  });

  it("基线值留空时为 undefined，填写时保留数字", () => {
    const withBaseline = toIndicatorInput(baseIndicatorForm({ baselineValue: "10" }));
    expect(withBaseline.ok).toBe(true);
    if (withBaseline.ok) {
      expect(withBaseline.input.baselineValue).toBe(10);
    }
    const empty = toIndicatorInput(baseIndicatorForm({ baselineValue: "  " }));
    expect(empty.ok).toBe(true);
    if (empty.ok) {
      expect(empty.input.baselineValue).toBeUndefined();
    }
  });

  it("名称为空时报错", () => {
    const result = toIndicatorInput(baseIndicatorForm({ name: "   " }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBeTruthy();
    }
  });

  it("目标值缺失或为负时报错", () => {
    const missing = toIndicatorInput(baseIndicatorForm({ targetValue: "" }));
    expect(missing.ok).toBe(false);
    const negative = toIndicatorInput(baseIndicatorForm({ targetValue: "-5" }));
    expect(negative.ok).toBe(false);
  });

  it("基线值不是数字时报错", () => {
    const result = toIndicatorInput(baseIndicatorForm({ baselineValue: "abc" }));
    expect(result.ok).toBe(false);
  });

  it("单位为空时报错", () => {
    const result = toIndicatorInput(baseIndicatorForm({ unit: " " }));
    expect(result.ok).toBe(false);
  });
});

describe("toMeasurementInput", () => {
  it("cumulative 直接取 value", () => {
    const result = toMeasurementInput(baseMeasurementForm(), INDICATOR_ID, "cumulative");
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("expected ok");
    }
    expect(result.input.value).toBe(12);
    expect(result.input.numerator).toBeUndefined();
    expect(result.input.denominator).toBeUndefined();
    expect(result.input.indicatorId).toBe(INDICATOR_ID);
    expect(result.input.activityId).toBe(ACTIVITY_ID);
    expect(result.input.evidenceVersionIds).toEqual([]);
  });

  it("ratio 由分子分母计算 value，分母为 0 报错", () => {
    const result = toMeasurementInput(
      baseMeasurementForm({ numerator: "3", denominator: "4" }),
      INDICATOR_ID,
      "ratio"
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input.value).toBeCloseTo(0.75);
      expect(result.input.numerator).toBe(3);
      expect(result.input.denominator).toBe(4);
    }

    const zero = toMeasurementInput(
      baseMeasurementForm({ numerator: "3", denominator: "0" }),
      INDICATOR_ID,
      "ratio"
    );
    expect(zero.ok).toBe(false);
    if (!zero.ok) {
      expect(zero.errors.denominator).toBeTruthy();
    }
  });

  it("ratio 分子缺失时报错", () => {
    const result = toMeasurementInput(
      baseMeasurementForm({ numerator: "", denominator: "4" }),
      INDICATOR_ID,
      "ratio"
    );
    expect(result.ok).toBe(false);
  });

  it("cumulative 缺失 value 报错", () => {
    const result = toMeasurementInput(
      baseMeasurementForm({ value: "" }),
      INDICATOR_ID,
      "cumulative"
    );
    expect(result.ok).toBe(false);
  });

  it("样本量为空时 undefined，非整数时报错", () => {
    const blank = toMeasurementInput(
      baseMeasurementForm({ sampleSize: "" }),
      INDICATOR_ID,
      "latest"
    );
    expect(blank.ok).toBe(true);
    if (blank.ok) {
      expect(blank.input.sampleSize).toBeUndefined();
    }

    const bad = toMeasurementInput(
      baseMeasurementForm({ sampleSize: "10.5" }),
      INDICATOR_ID,
      "latest"
    );
    expect(bad.ok).toBe(false);
  });

  it("未选择活动时报错", () => {
    const result = toMeasurementInput(
      baseMeasurementForm({ activityId: "" }),
      INDICATOR_ID,
      "cumulative"
    );
    expect(result.ok).toBe(false);
  });
});

describe("round-trip 表单映射", () => {
  it("indicator → form → input 不丢字段", () => {
    const indicator: Indicator = {
      id: INDICATOR_ID,
      projectId: "p",
      name: "满意率",
      level: "outcome",
      aggregation: "ratio",
      unit: "%",
      targetValue: 80,
      baselineValue: 50,
      required: false,
      methodNote: "问卷统计",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z"
    };
    const form = indicatorToForm(indicator);
    const result = toIndicatorInput(form);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input).toMatchObject({
        name: "满意率",
        level: "outcome",
        aggregation: "ratio",
        unit: "%",
        targetValue: 80,
        baselineValue: 50,
        required: false,
        methodNote: "问卷统计"
      });
    }
  });

  it("measurement → form → input 保留证据引用与样本量", () => {
    const measurement: Measurement = {
      id: "m",
      indicatorId: INDICATOR_ID,
      activityId: ACTIVITY_ID,
      revision: 2,
      status: "current",
      value: 0.8,
      numerator: 8,
      denominator: 10,
      sampleSize: 10,
      methodNote: "现场清点",
      evidenceVersionIds: ["v1", "v2"],
      createdAt: "2026-01-01T00:00:00.000Z"
    };
    const form = measurementToForm(measurement);
    const result = toMeasurementInput(form, INDICATOR_ID, "ratio");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input.numerator).toBe(8);
      expect(result.input.denominator).toBe(10);
      expect(result.input.sampleSize).toBe(10);
      expect(result.input.evidenceVersionIds).toEqual(["v1", "v2"]);
    }
  });
});

describe("空表单默认值", () => {
  it("指标空表单给出稳定默认", () => {
    const form = emptyIndicatorForm();
    expect(form.required).toBe(true);
    expect(form.level).toBe("outcome");
    expect(form.aggregation).toBe("cumulative");
    expect(form.methodNote).toBe("");
  });

  it("测量空表单 evidenceVersionIds 为空数组", () => {
    expect(emptyMeasurementForm().evidenceVersionIds).toEqual([]);
  });
});

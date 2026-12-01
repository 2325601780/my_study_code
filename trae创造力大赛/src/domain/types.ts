/**
 * 领域基础类型。
 * 实体类型不在本文件重复定义，统一由 schemas.ts 中的 Zod schema 推导。
 */

export type UUID = string;
export type ISODate = string;

/** 指标计算结果；缺失值必须用 undefined 表示，禁止 NaN / Infinity */
export interface MetricResult {
  indicatorId: UUID;
  actualValue?: number;
  completionRate?: number;
  numerator?: number;
  denominator?: number;
  sampleSize?: number;
  sourceActivityIds: UUID[];
  sourceMeasurementIds: UUID[];
  missingEvidence: boolean;
}

/**
 * 结论在界面上的展示状态，由领域状态（reviewState）+ 隐私风险 + 授权有效性推导。
 * 纯展示枚举，不持久化；审核板、报告过滤均基于此判断。
 */
export type ClaimStatus =
  | "confirmed"
  | "pending"
  | "missing-auth"
  | "need-evidence"
  | "high-risk"
  | "excluded";

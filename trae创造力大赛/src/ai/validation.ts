/**
 * AI 输出校验。两步：
 * 1) 宽松 Zod 接收模型 JSON（先接受、再映射、再约束）。
 * 2) 领域校验：evidenceId ∈ 输入证据集合；quote ⊂ 该证据原文；
 *    measurementIds ∈ 输入测量集合；measured_outcome 必须有 measurementIds；
 *    每条至少一个引用；≤ 6 条。
 *
 * 设计动机：模型输出不稳定，先用宽松 schema 接住，再在领域层过滤。
 * 全部失败时返回 INVALID_MODEL_OUTPUT（AGENTS §9 错误码表）。
 */

import { z } from "zod";
import type { Measurement } from "@/domain/schemas";

export const AI_MAX_CLAIMS = 6;

/**
 * 模型可能输出的 evidence_strength 别名 → 标准枚举。
 * claimSchema 要求: "record" | "testimony" | "measured" | "verified"
 * 模型可能输出: "weak" "moderate" "strong" 或直接输出标准值。
 */
const STRENGTH_ALIAS: Record<
  string,
  "record" | "testimony" | "measured" | "verified" | undefined
> = {
  weak: "testimony",
  moderate: "record",
  strong: "verified",
  record: "record",
  testimony: "testimony",
  measured: "measured",
  verified: "verified"
};

// 第一步：宽松 Zod schema —— 接收模型原始输出
const AI_RAW_SCHEMA = z
  .object({
    schemaVersion: z.number().optional(),
    locale: z.string().optional(),
    claims: z
      .array(
        z
          .object({
            kind: z.enum(["observation", "feedback", "measured_outcome"]),
            statement: z.string().max(400),
            citations: z
              .array(
                z
                  .object({
                    evidenceId: z.string().min(1),
                    quote: z.string().min(1).max(500)
                  })
                  .passthrough()
              )
              .max(20),
            measurementIds: z.array(z.string()).max(20).optional().default([]),
            evidenceStrength: z.string(),
            privacyRisk: z.enum(["none", "low", "high"]),
            evidence_strength: z.string().optional()
          })
          .passthrough()
      )
      .max(AI_MAX_CLAIMS)
      .optional()
      .default([]),
    gaps: z.array(z.string()).optional().default([]),
    warnings: z.array(z.string()).optional().default([])
  })
  .passthrough();

export interface ValidateInput {
  rawText: string;
  /** 组装好的证据视图（与 prompt 一致） */
  evidences: { id: string; text: string }[];
  measurements: Measurement[];
}

export interface ValidatedClaim {
  kind: "observation" | "feedback" | "measured_outcome";
  statement: string; // ≤ 240 字
  citations: { evidenceVersionId: string; quote: string }[]; // ≤ 300 字
  measurementIds: string[];
  evidenceStrength: "record" | "testimony" | "measured" | "verified";
  privacyRisk: "none" | "low" | "high";
}

export interface ValidateResult {
  ok: boolean;
  claims: ValidatedClaim[];
  gaps: string[];
  warnings: string[];
  /** 解析失败时的错误码（INVALID_MODEL_OUTPUT / 解析异常） */
  errorCode?: string;
}

/**
 * 解析 + 校验 + 过滤。
 * 返回的 claims 是可直接交给 Claim Repository 创建的草稿数组。
 */
export function validateAiOutput(input: ValidateInput): ValidateResult {
  let parsed: z.infer<typeof AI_RAW_SCHEMA>;
  try {
    // 模型可能在 JSON 外包了 ```json...```，先剥掉
    const stripped = stripCodeFence(input.rawText);
    parsed = AI_RAW_SCHEMA.parse(JSON.parse(stripped));
  } catch {
    return {
      ok: false,
      claims: [],
      gaps: [],
      warnings: [],
      errorCode: "INVALID_MODEL_OUTPUT"
    };
  }

  const evidenceMap = new Map(input.evidences.map((e) => [e.id, e.text]));
  const validEvidenceIds = new Set(input.evidences.map((e) => e.id));
  const validMeasurementIds = new Set(input.measurements.map((m) => m.id));

  const kept: ValidatedClaim[] = [];

  for (const raw of parsed.claims) {
    // evidenceStrength 别名映射
    const strengthKey = raw.evidence_strength ?? raw.evidenceStrength ?? "";
    const strength = STRENGTH_ALIAS[strengthKey.toLowerCase()];
    if (!strength) continue; // 无法识别的强度 → 丢弃

    // 引用：evidenceId 必须在输入里；quote 必须是该证据原文的子串
    const validCitations: { evidenceVersionId: string; quote: string }[] = [];
    for (const c of raw.citations) {
      if (!validEvidenceIds.has(c.evidenceId)) continue;
      const fullText = evidenceMap.get(c.evidenceId) ?? "";
      // quote 必须是原文的子串（忽略首尾空白，容忍大小写）
      const needle = c.quote.trim();
      if (needle.length === 0 || needle.length > 300) continue;
      if (fullText.toLowerCase().includes(needle.toLowerCase())) {
        validCitations.push({ evidenceVersionId: c.evidenceId, quote: needle });
      }
    }
    if (validCitations.length === 0) continue; // 没有有效引用 → 丢弃

    // measurementIds：过滤有效 ID；measured_outcome 必须至少一个
    const validMids = (raw.measurementIds ?? []).filter((id) => validMeasurementIds.has(id));
    if (raw.kind === "measured_outcome" && validMids.length === 0) continue;

    // statement 砍到 240 字
    const statement = (raw.statement ?? "").trim().slice(0, 240);
    if (statement.length === 0) continue;

    kept.push({
      kind: raw.kind,
      statement,
      citations: validCitations,
      measurementIds: validMids,
      evidenceStrength: strength,
      privacyRisk: raw.privacyRisk
    });
  }

  if (kept.length === 0) {
    return {
      ok: false,
      claims: [],
      gaps: parsed.gaps,
      warnings: parsed.warnings,
      errorCode: "INVALID_MODEL_OUTPUT"
    };
  }

  return {
    ok: true,
    claims: kept,
    gaps: parsed.gaps,
    warnings: parsed.warnings
  };
}

export function stripCodeFence(text: string): string {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return m ? m[1].trim() : text.trim();
}

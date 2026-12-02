/**
 * AI 提取候选结论的完整管道。
 *
 * 顺序：组装输入 → buildPrompt → callAi → validateAiOutput → createAiClaim
 * 任何步骤失败都抛出 AiError / DomainError，由 UI 层统一处理。
 *
 * 纯逻辑层，不依赖 React。调用方负责：
 * - 从 Dexie 取到 ProjectViewModel（activities / evidenceItems / evidenceVersions / measurements）
 * - 把 Item + Version 关联成 { id, sourceType, text } 视图
 * - 把 Activity + Indicator + Measurement 喂给 prompt
 */

import type { ImpactDb } from "@/data/db";
import type {
  Project,
  Indicator,
  Activity,
  EvidenceItem,
  EvidenceVersion,
  Measurement
} from "@/domain/schemas";
import { buildPrompt } from "./prompt";
import { validateAiOutput } from "./validation";
import { callAi, AiError } from "./client";
import { createAiClaim } from "@/data/repositories/claim-repository";
import { DomainError } from "@/domain/errors";

export { AiError, hintFor } from "./client";

export interface ExtractInput {
  db: ImpactDb;
  projectId: string;
  project: Project;
  indicators: Indicator[];
  activity: Activity;
  /** EvidenceVersion[]，已经是该活动 evidenceItems 的 currentVersionId 对应的版本 */
  evidenceVersions: EvidenceVersion[];
  /** EvidenceItem[]，按 currentVersionId 关联 */
  evidenceItems: EvidenceItem[];
  measurements: Measurement[]; // 该活动 current 测量
}

export interface ExtractResult {
  created: number; // 成功写入的 claim 数量
  totalCandidates: number; // AI 输出的候选总数
  durationMs: number;
  warnings: string[];
  gaps: string[];
  truncated: boolean; // 提示用户部分证据因长度被裁剪
}

/**
 * 组装 evidence 视图：{ id: version.id, sourceType: item.sourceType, text: version.textContent ?? "" }
 * 跳过无 textContent 的版本（纯媒体/外链）。
 */
export function assembleEvidenceViews(
  items: EvidenceItem[],
  versions: EvidenceVersion[]
): { id: string; sourceType: string; text: string }[] {
  const itemMap = new Map(items.map((i) => [i.currentVersionId, i.sourceType]));
  return versions
    .map((v) => ({
      id: v.id,
      sourceType: itemMap.get(v.id) ?? "unknown",
      text: v.textContent ?? ""
    }))
    .filter((e) => e.text.trim().length > 0);
}

export async function extractClaims(input: ExtractInput): Promise<ExtractResult> {
  if (input.evidenceVersions.length === 0) {
    throw new AiError("INVALID_REQUEST", "活动没有证据版本，无法整理候选结论");
  }

  const views = assembleEvidenceViews(input.evidenceItems, input.evidenceVersions);
  if (views.length === 0) {
    throw new AiError(
      "INVALID_REQUEST",
      "活动的证据都没有文字内容，无法整理候选结论"
    );
  }

  const promptInput = {
    project: input.project,
    indicators: input.indicators,
    activity: input.activity,
    evidences: views,
    measurements: input.measurements
      .filter((m) => m.status === "current" && m.activityId === input.activity.id)
  };

  const { system, user, truncated } = buildPrompt(promptInput);

  let aiResult;
  try {
    aiResult = await callAi({ system, user });
  } catch (err) {
    if (err instanceof AiError) throw err;
    throw new AiError("UPSTREAM_ERROR", (err as Error).message);
  }

  const validation = validateAiOutput({
    rawText: aiResult.content,
    evidences: views,
    measurements: promptInput.measurements
  });

  if (!validation.ok || validation.claims.length === 0) {
    // 校验全部失败 → 仍返回 gaps/warnings 供 UI 展示，但抛出 INVALID_MODEL_OUTPUT
    // 让 UI 知道"AI 输出了东西但全被过滤掉了"
    const err = new AiError("INVALID_MODEL_OUTPUT", "AI 输出未通过证据校验");
    (err as AiError & { details?: unknown }).details = {
      truncated,
      gaps: validation.gaps,
      warnings: validation.warnings
    };
    throw err;
  }

  // 写入
  let created = 0;
  for (const v of validation.claims) {
    try {
      await createAiClaim(input.db, input.projectId, input.activity.id, {
        kind: v.kind,
        statement: v.statement,
        citations: v.citations,
        measurementIds: v.measurementIds,
        evidenceStrength: v.evidenceStrength,
        privacyRisk: v.privacyRisk
      });
      created++;
    } catch (err) {
      // 单个 claim 写入失败不阻断其他
      if (err instanceof DomainError) continue;
      continue;
    }
  }

  return {
    created,
    totalCandidates: validation.claims.length,
    durationMs: aiResult.durationMs,
    warnings: validation.warnings,
    gaps: validation.gaps,
    truncated
  };
}

/**
 * AI 提示词构造。纯函数，不依赖 React / Dexie。
 *
 * 提示词契约（AGENTS §9）：
 * - schemaVersion: 1, locale: "zh-CN"
 * - 项目目标/对象/改变假设/≤5 指标
 * - 活动标题/日期/描述/测量摘要
 * - 1–10 条证据（≤10，每条 ≤1500 字符，总 ≤6000 字符）
 * - measurementIds
 * - aiConsentConfirmed: true
 *
 * 返回：{ system: string, user: string, truncated: boolean, charCount: number }
 * truncated = true 表示证据被裁剪，调用方需要提示用户。
 */

import type { Project, Indicator, Activity, Measurement } from "@/domain/schemas";
import { redact } from "./redaction";

const MAX_EVIDENCE_CHARS = 6000;
const MAX_SINGLE_CHARS = 1500;
const MAX_EVIDENCE_COUNT = 10;
const MAX_INDICATORS = 5;
const AI_MAX_CLAIMS = 6;

export interface PromptInput {
  project: Project;
  indicators: Indicator[]; // 项目指标，取前 5
  activity: Activity;
  /**
   * 调用方负责组装 EvidenceItem + EvidenceVersion：
   * - sourceType 来自 EvidenceItem.sourceType
   * - text 来自 EvidenceVersion.textContent（无文本的媒体/外链跳过）
   * - id 用 EvidenceVersion.id 作为引用锚点
   * 这样 prompt.ts 保持纯函数，不依赖 item↔version 关联逻辑。
   */
  evidences: { id: string; sourceType: string; text: string }[];
  measurements: Measurement[]; // 该活动的 current 测量
}

export interface PromptResult {
  system: string;
  user: string;
  /** 总证据字符数是否超出上限（已裁剪） */
  truncated: boolean;
  /** 实际发送的证据文本总字符数 */
  charCount: number;
}

const SYSTEM_PROMPT = `你是公益成效证据整理助手。约束：
1. 所有结论必须引用输入中的证据原文（evidenceId 对应输入的 [xxx]）。
2. 不补外部事实、不做因果判断、不推测缺失数字。
3. 不生成受益人原话。
4. 引用的原文 quote 必须是证据的精确片段，不能改写。
5. 数字只能来自 measurementIds 关联的测量或证据原文，不能编造。
6. privacyRisk: "none" / "low" / "high" 三档——原文出现姓名/地址/健康/未成年信息至少一项 = high；仅有姓名/化名 = low；否则 none。
7. evidenceStrength 四档：
   - "testimony" 依赖单一二手或匿名来源、参与者陈述
   - "record" 书面记录、登记条目、活动笔记
   - "measured" 结构化测量数据
   - "verified" 多个独立来源交叉印证
8. kind: "observation"（观察）/ "feedback"（反馈）/ "measured_outcome"（测量成果，必须关联 measurementIds）。
9. 最多输出 ${AI_MAX_CLAIMS} 条，按 evidenceStrength 从 verified → measured → record → testimony 排序。
10. 用 JSON 输出，schema_version: 1，locale: "zh-CN"。`;

export function buildPrompt(input: PromptInput): PromptResult {
  const trimmedIndicators = input.indicators.slice(0, MAX_INDICATORS);

  // 证据：限制条数 + 单条长度 + 总长度
  const rawEvidence = input.evidences
    .slice(0, MAX_EVIDENCE_COUNT)
    .map((e) => ({
      id: e.id,
      sourceType: e.sourceType,
      text: redact(e.text).slice(0, MAX_SINGLE_CHARS)
    }));

  // 贪心裁剪：从后往前砍直到总字符 ≤ MAX_EVIDENCE_CHARS
  const charCount = rawEvidence.reduce((s, e) => s + e.text.length, 0);
  const used: typeof rawEvidence = [];
  let truncated = false;
  for (const e of rawEvidence) {
    if (used.length >= MAX_EVIDENCE_COUNT) break;
    if (charCount > MAX_EVIDENCE_CHARS && used.length > 0) {
      truncated = true;
      break;
    }
    used.push(e);
  }
  if (used.length < rawEvidence.length) truncated = true;

  const indicatorLines = trimmedIndicators
    .map(
      (ind) =>
        `  - [${ind.id}] ${ind.name} (${ind.level}, ${ind.aggregation}, 单位:${ind.unit})`
    )
    .join("\n");

  const measurementLines = input.measurements
    .map(
      (m) =>
        `  - [${m.id}] indicator=${m.indicatorId} value=${formatMeasurementValue(m)}`
    )
    .join("\n");

  const evidenceLines = used
    .map(
      (e) =>
        `  [${e.id}] type=${e.sourceType}\n  """\n  ${indent(e.text)}\n  """`
    )
    .join("\n\n");

  const user = `schema_version: 1
locale: zh-CN

# 项目
问题: ${input.project.problem}
目标: ${input.project.goal}
对象: ${input.project.beneficiaryGroup}
改变假设: ${input.project.changeHypothesis || "(未填写)"}

# 指标
${indicatorLines || "  (无)"}

# 活动
标题: ${input.activity.title}
日期: ${input.activity.date.slice(0, 10)}
描述: ${input.activity.description || "(无)"}
参与者: ${input.activity.participantCount} / 志愿者: ${input.activity.volunteerCount} / 志愿时长: ${input.activity.volunteerHours}h

# 本场活动测量
${measurementLines || "  (无)"}

# 证据（已脱敏）
${evidenceLines || "  (无)"}

# 任务
请根据以上证据，提炼候选结论。每条结论必须至少引用一条证据原文。
ai_consent_confirmed: true

输出 JSON 格式：
{
  "claims": [
    {
      "kind": "observation" | "feedback" | "measured_outcome",
      "statement": "...（≤240字）",
      "citations": [{"evidenceId": "...", "quote": "...（精确片段，≤300字）"}],
      "measurementIds": ["..."],
      "evidenceStrength": "weak" | "moderate" | "strong",
      "privacyRisk": "none" | "low" | "high"
    }
  ],
  "gaps": ["证据不足的方向..."],
  "warnings": ["需要人工核对的点..."]
}`;

  return {
    system: SYSTEM_PROMPT,
    user,
    truncated,
    charCount
  };
}

function indent(text: string): string {
  return text.split("\n").map((line) => `  ${line}`).join("\n");
}

function formatMeasurementValue(m: Measurement): string {
  if (m.value !== undefined && m.value !== null) return String(m.value);
  if (m.numerator !== undefined || m.denominator !== undefined) {
    const n = m.numerator ?? "?";
    const d = m.denominator ?? "?";
    return `${n}/${d}`;
  }
  return "(未填)";
}

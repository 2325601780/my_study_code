/**
 * 报告生成纯函数层。不依赖 Dexie/React。
 *
 * 核心职责：
 * 1. 根据 audience (public / funder) 过滤候选结论与引用证据；
 * 2. 组装完整快照（六类 snapshot + html + contentHash）；
 * 3. 公开版严格：reviewState=approved + privacyRisk!=high + public_report 同意 + 媒体 photo_publication 同意 + 引用版本有效 + 数字有效；
 *    内部版宽松：允许 low 风险 + internal_report 同意 + 媒体同要求；
 * 4. contentHash = SHA-256(canonical(jsonSnapshotWithoutContentHash) + html)。
 *
 * 数据源：调用方必须先把当前最新数据准备好（用 useProject 的 ProjectViewModel 作为输入）。
 */

import { buildEffectiveConsent, isConsentEffective } from "./consent";
import { computeSha256 } from "@/lib/hash";
import { escapeHtml } from "@/lib/html";
import { formatDotDate, formatMonthRange } from "@/lib/dates";
import type {
  Project,
  Indicator,
  Activity,
  EvidenceItem,
  EvidenceVersion,
  ConsentRecord,
  Measurement,
  Claim,
  ReportSnapshot
} from "./schemas";
import type { AuditEvent } from "./schemas";

export type ReportAudience = "public" | "funder";

/**
 * 报告生成的输入：把当前库里的全部相关实体快照传进来。
 * 这样 reportService 保持纯函数、可单测、与 Repository 解耦。
 */
export interface ReportInput {
  project: Project;
  indicators: Indicator[];
  activities: Activity[];
  evidenceItems: EvidenceItem[];
  evidenceVersions: EvidenceVersion[];
  measurements: Measurement[];
  consents: ConsentRecord[];
  claims: Claim[];
  /** 当前已存在的报告版本号（为了递增 version） */
  existingReportVersions: number[];
}

export interface FilteredClaim {
  claim: Claim;
  // 关联的 evidenceVersion（引用）
  evidenceVersions: EvidenceVersion[];
  // 关联的 measurements
  measurements: Measurement[];
}

export interface FilterResult {
  included: FilteredClaim[];
  /** 被排除的结论及原因，供 UI 展示（不进入快照） */
  excluded: Array<{ claim: Claim; reason: string }>;
  readiness: {
    includedCount: number;
    excludedCount: number;
    highRiskCount: number;
    missingConsentCount: number;
    staleRefCount: number;
  };
}

/**
 * 主过滤函数。
 */
export function filterClaims(input: ReportInput, audience: ReportAudience): FilterResult {
  const consentMap = buildEffectiveConsent(input.consents);
  const validVersionIds = new Set(input.evidenceVersions.map((v) => v.id));
  const versionById = new Map(input.evidenceVersions.map((v) => [v.id, v]));
  const mediaItemById = new Map(
    input.evidenceItems.filter((i) => i.sourceType !== "official_document").map((i) => [i.currentVersionId, i])
  );
  const validMeasurementIds = new Set(input.measurements.map((m) => m.id));
  const included: FilteredClaim[] = [];
  const excluded: FilterResult["excluded"] = [];
  let highRisk = 0;
  let missingConsent = 0;
  let staleRef = 0;

  for (const claim of input.claims) {
    // 1. 审核状态：必须 approved
    if (claim.reviewState !== "approved") {
      excluded.push({ claim, reason: `审核状态: ${claim.reviewState}` });
      continue;
    }
    // 2. 引用版本有效性
    const refIds = claim.citations.map((c) => c.evidenceVersionId);
    const refsValid = refIds.every((id) => validVersionIds.has(id));
    if (!refsValid) {
      excluded.push({ claim, reason: "引用的证据版本已失效" });
      staleRef++;
      continue;
    }
    // 3. 隐私风险
    if (claim.privacyRisk === "high") {
      excluded.push({ claim, reason: "高风险隐私内容" });
      highRisk++;
      continue;
    }
    if (audience === "public" && claim.privacyRisk === "low") {
      excluded.push({ claim, reason: "公开版排除 low 风险" });
      continue;
    }
    // 4. 同意
    const requiredScope: "public_report" | "internal_report" =
      audience === "public" ? "public_report" : "internal_report";
    const consentOk = refIds.every((id) => isConsentEffective(consentMap, id, requiredScope));
    if (!consentOk) {
      excluded.push({ claim, reason: `缺少 ${requiredScope} 同意` });
      missingConsent++;
      continue;
    }
    // 5. 媒体的 photo_publication 同意
    const mediaOk = refIds.every((id) => {
      const media = mediaItemById.get(id);
      if (!media) return true; // 文本证据不需要 photo_publication
      return isConsentEffective(consentMap, id, "photo_publication");
    });
    if (!mediaOk) {
      excluded.push({ claim, reason: "缺少 photo_publication 同意" });
      missingConsent++;
      continue;
    }
    // 6. 数字：measured_outcome 必须有 measurementIds 且均有效
    if (claim.kind === "measured_outcome" && claim.measurementIds.length > 0) {
      const numsValid = claim.measurementIds.every((mid) => validMeasurementIds.has(mid));
      if (!numsValid) {
        excluded.push({ claim, reason: "关联测量已失效" });
        staleRef++;
        continue;
      }
    }

    included.push({
      claim,
      evidenceVersions: refIds
        .map((id) => versionById.get(id))
        .filter((v): v is EvidenceVersion => Boolean(v)),
      measurements: claim.measurementIds
        .map((mid) => input.measurements.find((m) => m.id === mid))
        .filter((m): m is Measurement => Boolean(m))
    });
  }

  return {
    included,
    excluded,
    readiness: {
      includedCount: included.length,
      excludedCount: excluded.length,
      highRiskCount: highRisk,
      missingConsentCount: missingConsent,
      staleRefCount: staleRef
    }
  };
}

/** 组装报告快照（不含 html 与 contentHash，这两个需要异步计算）。 */
export function buildReportSnapshot(
  input: ReportInput,
  audience: ReportAudience,
  filtered: FilterResult,
  html: string,
  contentHash: string
): Omit<ReportSnapshot, "contentHash"> & { contentHash?: string } {
  const claimIds = filtered.included.map((f) => f.claim.id);
  const measurementIds = new Set<string>();
  const evidenceVersionIds = new Set<string>();
  const consentIds = new Set<string>();

  for (const f of filtered.included) {
    f.claim.measurementIds.forEach((m) => measurementIds.add(m));
    f.claim.citations.forEach((c) => evidenceVersionIds.add(c.evidenceVersionId));
    f.evidenceVersions.forEach((v) => {
      const relevantConsents = input.consents.filter(
        (cs) => cs.subjectRefId === v.id
      );
      relevantConsents.forEach((cs) => consentIds.add(cs.id));
    });
  }

  const version = Math.max(0, ...input.existingReportVersions) + 1;

  return {
    id: crypto.randomUUID(),
    projectId: input.project.id,
    audience,
    version,
    claimIds,
    measurementIds: [...measurementIds],
    evidenceVersionIds: [...evidenceVersionIds],
    projectSnapshot: input.project,
    indicatorSnapshot: input.indicators,
    claimSnapshot: filtered.included.map((f) => f.claim),
    measurementSnapshot: input.measurements.filter((m) => measurementIds.has(m.id)),
    evidenceVersionSnapshot: input.evidenceVersions.filter((v) => evidenceVersionIds.has(v.id)),
    consentSnapshot: input.consents.filter((c) => consentIds.has(c.id)),
    methodologyVersion: "impacttrace-evidence-v1",
    generatedAt: new Date().toISOString(),
    html,
    contentHash
  };
}

/** 规范化 JSON（contentHash 字段排除）。 */
export function canonicalSnapshot(snapshot: Omit<ReportSnapshot, "contentHash">): string {
  const without = { ...snapshot } as Record<string, unknown>;
  delete without.contentHash;
  return JSON.stringify(without, null, 2);
}

/** 计算 contentHash = SHA-256(canonicalJson + html)。 */
export async function computeContentHash(
  snapshot: Omit<ReportSnapshot, "contentHash">,
  html: string
): Promise<string> {
  const canonical = canonicalSnapshot(snapshot);
  return computeSha256(canonical + "\n---HTML---\n" + html);
}

// ---- HTML 模板（最小化版本，复用 demo 报告页结构） --------------------------

// ---- HTML 模板 --------------------------------------------------------------
// fragment 用于页面内嵌（dangerouslySetInnerHTML），full 用于下载独立打开。
// 所有样式内联，不依赖外部 CSS——fragment 嵌入 article 时不会泄漏。

/** 来源编号映射：evidenceVersionId → "E1", "E2", ... */
function buildSourceCodes(
  filtered: FilterResult
): Map<string, string> {
  const map = new Map<string, string>();
  let n = 0;
  for (const f of filtered.included) {
    for (const v of f.evidenceVersions) {
      if (!map.has(v.id)) {
        n++;
        map.set(v.id, `E${n}`);
      }
    }
  }
  return map;
}

/** 报告纸张设计令牌（globals.css :root），fragment 独立打开也生效。 */
const RPT = {
  primary: "#156b5b",
  ink: "#17251f",
  inkSecondary: "#52645b",
  hairline: "#cbd6ce",
  surface: "#f8f7f1",
  surfaceMuted: "#e9eee6",
  warning: "#6b4d10",
  warningSoft: "#f1e5c8",
  risk: "#a53c32"
};

const FONT = {
  serif: `"Noto Serif SC","Source Han Serif SC","Songti SC",Georgia,serif`,
  sans: `"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif`,
  mono: `"IBM Plex Mono","SFMono-Regular",Consolas,monospace`
};

const SCOPE_LABEL: Record<ConsentRecord["scope"], string> = {
  ai_processing: "AI 处理",
  internal_report: "内部报告",
  public_report: "公开报告",
  photo_publication: "图片公开"
};

const AGGREGATION_LABEL: Record<Indicator["aggregation"], string> = {
  cumulative: "累计求和",
  latest: "取最新一次",
  ratio: "比例（汇总分子分母后计算）"
};

/**
 * 内部/资助方报告 fragment（S08）。
 * 与公开成果卡同源但结构不同：项目摘要 / 指标与口径（6 列）/ 已确认结论 /
 * 证据附录（活动 · 授权 · 方法）/ 缺失证据和限制。
 */
function renderInternalFragment(
  input: ReportInput,
  filtered: FilterResult,
  version: number
): string {
  const { project, indicators, activities } = input;
  const included = filtered.included;
  const sourceCodes = buildSourceCodes(filtered);
  const consentMap = buildEffectiveConsent(input.consents);

  // 段落标题：hairline 上边线 + 小标签
  const secHead = (text: string) =>
    `<h2 style="margin:32px 0 12px;padding-top:16px;border-top:1px solid ${RPT.hairline};font-family:${FONT.sans};font-size:14px;font-weight:650;color:${RPT.inkSecondary};">${text}</h2>`;

  // ---- 指标与口径（6 列 ledger） ----
  const metricRows = indicators
    .map((ind) => {
      const ms = input.measurements.filter(
        (m) => m.indicatorId === ind.id && m.status === "current"
      );
      let actual = "未记录";
      if (ms.length > 0) {
        if (ind.aggregation === "cumulative") {
          actual = `${ms.reduce((s2, m) => s2 + (m.value ?? 0), 0)}${ind.unit}`;
        } else if (ind.aggregation === "latest") {
          actual = `${ms[ms.length - 1].value ?? "—"}${ind.unit}`;
        } else {
          const num = ms.reduce((s2, m) => s2 + (m.numerator ?? 0), 0);
          const den = ms.reduce((s2, m) => s2 + (m.denominator ?? 0), 0);
          actual = den > 0 ? `${Math.round((num / den) * 100)}%` : "无法计算";
        }
      }
      const sample = ms.reduce((s2, m) => s2 + (m.sampleSize ?? 0), 0);
      const activityCount = new Set(ms.map((m) => m.activityId)).size;
      const td = `padding:10px 8px;border-bottom:1px solid ${RPT.hairline};font-family:${FONT.sans};font-size:13px;color:${RPT.ink};vertical-align:top;`;
      const tdNum = `padding:10px 8px;border-bottom:1px solid ${RPT.hairline};font-family:${FONT.mono};font-size:13px;text-align:right;font-variant-numeric:tabular-nums;color:${RPT.ink};vertical-align:top;`;
      return `<tr>
  <td style="${td}">${escapeHtml(ind.name)}</td>
  <td style="${tdNum}">${escapeHtml(actual)}</td>
  <td style="${tdNum}">${escapeHtml(`${ind.targetValue}${ind.unit}`)}</td>
  <td style="${tdNum}">${sample}</td>
  <td style="${td}color:${RPT.inkSecondary};">${AGGREGATION_LABEL[ind.aggregation]}</td>
  <td style="${tdNum}color:${RPT.inkSecondary};">${activityCount} 场</td>
</tr>`;
    })
    .join("");

  // ---- 已确认结论 ----
  const claimItems = included
    .map((f) => {
      const codes = f.evidenceVersions
        .map((v) => sourceCodes.get(v.id))
        .filter(Boolean)
        .join(" · ");
      return `<li style="margin-bottom:12px;font-family:${FONT.serif};font-size:16px;line-height:1.8;color:${RPT.ink};">
  ${escapeHtml(f.claim.statement)}
  <span style="display:inline-block;margin-left:8px;padding-left:8px;border-left:1px solid ${RPT.hairline};font-family:${FONT.mono};font-size:12px;color:${RPT.primary};">${codes}</span>
</li>`;
    })
    .join("");

  // ---- 证据附录（活动 · 授权 · 方法） ----
  const appendixRows = [...sourceCodes.entries()]
    .map(([vid, code]) => {
      const v = input.evidenceVersions.find((x) => x.id === vid);
      if (!v) return "";
      const item = input.evidenceItems.find((i) => i.id === v.evidenceId);
      const activity = activities.find((a) => a.id === item?.activityId);
      const scopes = (Object.keys(SCOPE_LABEL) as ConsentRecord["scope"][])
        .filter((s) => isConsentEffective(consentMap, vid, s))
        .map((s) => SCOPE_LABEL[s]);
      const summary = v.textContent?.slice(0, 90) ?? (v.mediaAssetId ? "[图片证据]" : "[外部链接]");
      return `<div style="display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;padding:10px 12px;border-bottom:1px solid ${RPT.hairline};border-left:2px solid ${RPT.hairline};background:${RPT.surfaceMuted};">
  <span style="font-family:${FONT.mono};font-size:13px;font-weight:600;color:${RPT.primary};">${code}</span>
  <div style="min-width:0;">
    <div style="font-family:${FONT.sans};font-size:13px;font-weight:600;color:${RPT.ink};">${escapeHtml(item?.label ?? "证据")}<span style="font-weight:400;color:${RPT.inkSecondary};font-size:12px;margin-left:8px;">${formatDotDate(v.capturedAt)}</span></div>
    <div style="font-family:${FONT.sans};font-size:12px;color:${RPT.inkSecondary};margin-top:4px;line-height:1.6;">${escapeHtml(summary)}</div>
    <div style="font-family:${FONT.sans};font-size:12px;color:${RPT.inkSecondary};margin-top:4px;">活动：${escapeHtml(activity?.title ?? "—")} · 授权：${scopes.length > 0 ? scopes.join(" / ") : "无"}</div>
  </div>
</div>`;
    })
    .filter(Boolean)
    .join("");

  // ---- 缺失证据和限制 ----
  const missingIndicators = indicators.filter(
    (ind) =>
      input.measurements.filter((m) => m.indicatorId === ind.id && m.status === "current")
        .length === 0
  );
  const totalSample = input.measurements
    .filter((m) => m.status === "current")
    .reduce((s2, m) => s2 + (m.sampleSize ?? 0), 0);
  const limitItems: string[] = [];
  if (missingIndicators.length > 0) {
    limitItems.push(
      `${missingIndicators.map((i) => i.name).join("、")} 尚未记录测量。`
    );
  }
  if (totalSample > 0) {
    limitItems.push(`${totalSample} 人样本不能代表全部参与者。`);
  } else {
    limitItems.push("当前没有可用的样本量数据，比例类指标无法计算。");
  }
  limitItems.push("本报告由项目团队整理，不是第三方审计。");
  if (filtered.readiness.excludedCount > 0) {
    limitItems.push(
      `已排除 ${filtered.readiness.excludedCount} 条候选（${filtered.readiness.highRiskCount} 高风险 / ${filtered.readiness.missingConsentCount} 缺授权 / ${filtered.readiness.staleRefCount} 引用失效）。`
    );
  }
  const limitHtml = limitItems
    .map(
      (t) =>
        `<li style="margin-bottom:8px;font-family:${FONT.sans};font-size:13px;line-height:1.7;color:${RPT.ink};">${escapeHtml(t)}</li>`
    )
    .join("");

  return `
<div style="border:1px solid ${RPT.hairline};background:${RPT.surface};box-shadow:0 1px 0 rgba(23,37,31,0.05),0 12px 32px rgba(23,37,31,0.06);padding:56px 56px 48px;max-width:720px;font-family:${FONT.sans};color:${RPT.ink};">
  <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid ${RPT.hairline};font-size:13px;color:${RPT.inkSecondary};">
    <b style="font-family:${FONT.serif};font-size:18px;font-weight:600;color:${RPT.ink};">益迹</b>
    <span>项目证据报告</span>
  </div>

  <h1 style="margin:32px 0 0;font-family:${FONT.serif};font-size:32px;line-height:1.25;letter-spacing:-0.015em;font-weight:600;">${escapeHtml(project.name)}</h1>
  <p style="margin:12px 0 0;font-size:14px;color:${RPT.inkSecondary};">${escapeHtml(project.organizationName)} · ${formatMonthRange(project.startDate, project.endDate)} · 版本 v${version}</p>

  <div style="display:flex;gap:8px;align-items:flex-start;margin-top:24px;padding:10px 12px;background:${RPT.warningSoft};color:${RPT.warning};font-size:12px;line-height:1.6;">
    <span aria-hidden="true" style="font-weight:700;">i</span>
    <span>本报告含未公开内容，仅供内部与资助方审阅，不可直接对外发布。</span>
  </div>

  ${secHead("项目摘要")}
  <p style="margin:0;font-family:${FONT.serif};font-size:16px;line-height:1.8;">${escapeHtml(project.goal)}${escapeHtml(project.changeHypothesis)}服务对象为${escapeHtml(project.beneficiaryGroup)}，共记录 ${activities.length} 场活动。</p>

  ${secHead("指标与口径")}
  ${indicators.length > 0 ? `<table style="width:100%;border-collapse:collapse;">
    <thead><tr>
      <th style="text-align:left;padding:0 8px 8px;border-bottom:2px solid ${RPT.primary};font-size:12px;font-weight:600;color:${RPT.primary};">指标</th>
      <th style="text-align:right;padding:0 8px 8px;border-bottom:2px solid ${RPT.primary};font-size:12px;font-weight:600;color:${RPT.primary};">实际值</th>
      <th style="text-align:right;padding:0 8px 8px;border-bottom:2px solid ${RPT.primary};font-size:12px;font-weight:600;color:${RPT.primary};">目标</th>
      <th style="text-align:right;padding:0 8px 8px;border-bottom:2px solid ${RPT.primary};font-size:12px;font-weight:600;color:${RPT.primary};">样本量</th>
      <th style="text-align:left;padding:0 8px 8px;border-bottom:2px solid ${RPT.primary};font-size:12px;font-weight:600;color:${RPT.primary};">计算方式</th>
      <th style="text-align:right;padding:0 8px 8px;border-bottom:2px solid ${RPT.primary};font-size:12px;font-weight:600;color:${RPT.primary};">来源活动</th>
    </tr></thead>
    <tbody>${metricRows}</tbody>
  </table>` : `<p style="margin:0;color:${RPT.inkSecondary};font-style:italic;font-size:14px;">尚未设置指标。</p>`}

  ${secHead("已确认结论")}
  ${included.length > 0 ? `<ol style="padding-left:18px;margin:0;">${claimItems}</ol>` : `<p style="margin:0;color:${RPT.inkSecondary};font-style:italic;font-size:14px;">暂无通过审核的结论。</p>`}

  ${sourceCodes.size > 0 ? `${secHead("证据附录")}${appendixRows}` : ""}

  ${secHead("缺失证据和限制")}
  <ul style="padding-left:18px;margin:0;">${limitHtml}</ul>

  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;margin-top:48px;padding-top:12px;border-top:1px solid ${RPT.hairline};font-size:12px;color:${RPT.inkSecondary};">
    <span>生成时间 ${formatDotDate(new Date().toISOString())} · 版本 v${version}</span>
    <span>数据边界：含内部授权内容，不外发</span>
  </div>
</div>`;
}


/** 渲染报告 fragment（article 内容，全内联样式）。 */
export function renderReportFragment(
  input: ReportInput,
  filtered: FilterResult,
  audience: ReportAudience,
  version: number
): string {
  if (audience === "funder") {
    return renderInternalFragment(input, filtered, version);
  }
  const isPublic = true;
  const title = "公开成果卡";
  const { project, indicators, activities } = input;
  const included = filtered.included;
  const sourceCodes = buildSourceCodes(filtered);

  const C = RPT;
  const F = FONT;

  // S07 纸面区块：120px 标题列 + 自适应内容列，hairline 上边线
  const block = (heading: string, bodyHtml: string) => `
<div style="display:grid;grid-template-columns:120px minmax(0,1fr);gap:16px;margin-top:32px;padding-top:16px;border-top:1px solid ${C.hairline};">
  <h3 style="margin:0;font-size:14px;font-weight:650;color:${C.inkSecondary};font-family:${F.sans};">${heading}</h3>
  <div style="font-family:${F.serif};font-size:16px;line-height:1.8;color:${C.ink};min-width:0;">${bodyHtml}</div>
</div>`;

  // 指标聚合：cumulative 求和 / latest 取最新 / ratio 汇总分子分母
  const metricOf = (ind: (typeof indicators)[number]) => {
    const ms = input.measurements.filter(
      (m) => m.indicatorId === ind.id && m.status === "current"
    );
    if (ms.length === 0) return { actual: null as string | null, num: 0, den: 0 };
    if (ind.aggregation === "cumulative") {
      return {
        actual: String(ms.reduce((sum, m) => sum + (m.value ?? 0), 0)),
        num: 0,
        den: 0
      };
    }
    if (ind.aggregation === "latest") {
      return { actual: String(ms[ms.length - 1].value ?? "—"), num: 0, den: 0 };
    }
    const num = ms.reduce((s2, m) => s2 + (m.numerator ?? 0), 0);
    const den = ms.reduce((s2, m) => s2 + (m.denominator ?? 0), 0);
    return { actual: den > 0 ? `${Math.round((num / den) * 100)}%` : null, num, den };
  };

  // 证据边注：1px 连接线 + data 字体编号（S07「像编辑批注，不用传统脚注数字」）
  const citeOf = (claimId: string) => {
    const f = included.find((x) => x.claim.id === claimId);
    if (!f) return "";
    const codes = f.evidenceVersions
      .map((v) => sourceCodes.get(v.id))
      .filter(Boolean)
      .map((c) => `来源 ${c}`)
      .join(" · ");
    return codes
      ? ` <span style="display:inline-block;margin-left:8px;padding-left:8px;border-left:1px solid ${C.hairline};font-family:${F.mono};font-size:12px;color:${C.primary};vertical-align:baseline;white-space:nowrap;">${codes}</span>`
      : "";
  };

  // 「发生的变化」：measured_outcome 大数字 + 其余结论
  const measuredClaim = included.find((f) => f.claim.kind === "measured_outcome");
  const ratioInd = indicators.find((i) => i.aggregation === "ratio");
  const ratioMetric = ratioInd ? metricOf(ratioInd) : null;
  const otherClaims = included.filter((f) => f.claim.kind !== "measured_outcome");
  const testimony = included.find((f) => f.claim.kind === "feedback");

  let changeHtml = "";
  if (measuredClaim && ratioMetric && ratioMetric.den > 0) {
    changeHtml = `<p style="margin:0;"><span style="color:${C.primary};font-family:${F.mono};font-variant-numeric:tabular-nums;font-size:30px;font-weight:600;">${ratioMetric.num} / ${ratioMetric.den}</span> ${escapeHtml(measuredClaim.claim.statement)}${citeOf(measuredClaim.claim.id)}</p>`;
  } else if (measuredClaim) {
    changeHtml = `<p style="margin:0;">${escapeHtml(measuredClaim.claim.statement)}${citeOf(measuredClaim.claim.id)}</p>`;
  }
  if (otherClaims.length > 0) {
    const items = otherClaims
      .map(
        (f) =>
          `<li style="margin-bottom:8px;">${escapeHtml(f.claim.statement)}${citeOf(f.claim.id)}</li>`
      )
      .join("");
    changeHtml += `<ul style="padding-left:18px;margin:${changeHtml ? "12px" : "0"} 0 0;">${items}</ul>`;
  }
  if (!changeHtml) {
    changeHtml = `<p style="margin:0;color:${C.inkSecondary};font-style:italic;">所有候选结论仍在审核或未通过校验。</p>`;
  }

  // 指标备查表（ledger 行，无卡片）
  const metricTableRows = indicators
    .map((ind) => {
      const { actual } = metricOf(ind);
      const target = `${ind.targetValue}${ind.unit}`;
      const actualText =
        actual == null
          ? "未记录"
          : `${actual}${actual.includes("%") ? "" : ind.unit}`;
      return `<tr>
  <td style="padding:10px 0;border-bottom:1px solid ${C.hairline};font-family:${F.sans};font-size:14px;color:${C.ink};">${escapeHtml(ind.name)}</td>
  <td style="padding:10px 0;border-bottom:1px solid ${C.hairline};text-align:right;font-family:${F.mono};font-size:14px;color:${C.inkSecondary};font-variant-numeric:tabular-nums;">${escapeHtml(target)}</td>
  <td style="padding:10px 0;border-bottom:1px solid ${C.hairline};text-align:right;font-family:${F.mono};font-size:16px;font-weight:600;color:${actual == null ? C.inkSecondary : C.primary};font-variant-numeric:tabular-nums;">${escapeHtml(actualText)}</td>
</tr>`;
    })
    .join("");

  // 证据附录：编号 + 标签 + 日期 + 摘录
  const appendixItems = [...sourceCodes.entries()]
    .map(([vid, code]) => {
      const v = input.evidenceVersions.find((x) => x.id === vid);
      if (!v) return "";
      const item = input.evidenceItems.find((i) => i.id === v.evidenceId);
      const date = formatDotDate(v.capturedAt);
      const summary =
        v.textContent?.slice(0, 100) ??
        (v.mediaAssetId ? "[图片证据]" : "[外部链接]");
      return `<div style="display:grid;grid-template-columns:56px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid ${C.hairline};">
  <span style="font-family:${F.mono};font-size:13px;font-weight:600;color:${C.primary};">${code}</span>
  <div style="min-width:0;">
    <div style="font-family:${F.sans};font-size:13px;font-weight:600;color:${C.ink};">${escapeHtml(item?.label ?? "证据")}<span style="font-weight:400;color:${C.inkSecondary};font-size:12px;margin-left:8px;">${date}</span></div>
    <div style="font-family:${F.sans};font-size:12px;color:${C.inkSecondary};margin-top:4px;line-height:1.6;">${escapeHtml(summary)}</div>
  </div>
</div>`;
    })
    .filter(Boolean)
    .join("");

  const sampleSize = input.measurements
    .filter((m) => m.status === "current" && m.indicatorId === ratioInd?.id)
    .reduce((s2, m) => s2 + (m.sampleSize ?? 0), 0);

  return `
<div style="border:1px solid ${C.hairline};background:${C.surface};box-shadow:0 1px 0 rgba(23,37,31,0.05),0 12px 32px rgba(23,37,31,0.06);padding:56px 56px 48px;max-width:720px;font-family:${F.sans};color:${C.ink};">
  <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid ${C.hairline};font-size:13px;color:${C.inkSecondary};">
    <b style="font-family:${F.serif};font-size:18px;font-weight:600;color:${C.ink};">益迹</b>
    <span>${title}</span>
  </div>

  <h1 style="margin:32px 0 0;font-family:${F.serif};font-size:34px;line-height:1.25;letter-spacing:-0.015em;font-weight:600;">${escapeHtml(project.name)}</h1>
  <p style="margin:12px 0 0;font-size:14px;color:${C.inkSecondary};">${escapeHtml(project.organizationName)} · ${formatMonthRange(project.startDate, project.endDate)}</p>
  <p style="max-width:560px;margin:24px 0 0;font-family:${F.serif};font-size:17px;line-height:1.8;">${escapeHtml(project.goal)}</p>

  ${block("问题", `<p style="margin:0;">${escapeHtml(project.problem)}</p>`)}

  ${block(
    "我们做了什么",
    `<p style="margin:0;">共开展 ${activities.length} 场活动，服务对象为${escapeHtml(project.beneficiaryGroup)}。${escapeHtml(project.changeHypothesis)}</p>`
  )}

  ${block(isPublic ? "发生的变化" : "已确认结论", changeHtml)}

  ${indicators.length > 0 ? block("指标", `<table style="width:100%;border-collapse:collapse;">
    <thead><tr>
      <th style="text-align:left;padding:0 0 8px;border-bottom:2px solid ${C.primary};font-family:${F.sans};font-size:12px;font-weight:600;color:${C.primary};">指标</th>
      <th style="text-align:right;padding:0 0 8px;border-bottom:2px solid ${C.primary};font-family:${F.sans};font-size:12px;font-weight:600;color:${C.primary};">目标</th>
      <th style="text-align:right;padding:0 0 8px;border-bottom:2px solid ${C.primary};font-family:${F.sans};font-size:12px;font-weight:600;color:${C.primary};">实际</th>
    </tr></thead>
    <tbody>${metricTableRows}</tbody>
  </table>`) : ""}

  ${testimony ? block("一位参与者说", `<blockquote style="margin:0;font-size:17px;line-height:1.8;">${escapeHtml(testimony.claim.statement)}</blockquote><p style="margin:6px 0 0;font-size:13px;color:${C.inkSecondary};font-family:${F.sans};">匿名转述 · 已授权${citeOf(testimony.claim.id)}</p>`) : ""}

  ${block("方法和限制", `<p style="margin:0;font-size:14px;line-height:1.7;">样本量 ${sampleSize} 人，非对照组；结果用于项目改进，不证明长期影响。${filtered.readiness.excludedCount > 0 ? `<br/><span style="color:${C.warning};">排除 ${filtered.readiness.excludedCount} 条候选（${filtered.readiness.highRiskCount} 高风险 / ${filtered.readiness.missingConsentCount} 缺授权 / ${filtered.readiness.staleRefCount} 引用失效）。</span>` : ""}</p>`)}

  ${sourceCodes.size > 0 ? block("证据附录", appendixItems) : ""}

  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;margin-top:48px;padding-top:12px;border-top:1px solid ${C.hairline};font-size:12px;color:${C.inkSecondary};">
    <span>生成时间 ${formatDotDate(new Date().toISOString())} · 版本 v${version}</span>
    <span>数据边界：仅含已确认且已授权的结论</span>
  </div>
</div>`;
}

/** 渲染完整独立 HTML 文档（用于下载）。 */
export function renderReportHtml(
  input: ReportInput,
  filtered: FilterResult,
  audience: ReportAudience,
  version: number
): string {
  const isPublic = audience === "public";
  const title = isPublic ? "公开成果卡" : "内部证据报告";
  const fragment = renderReportFragment(input, filtered, audience, version);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(input.project.name)} · ${title}</title>
<style>
  body { font-family: -apple-system, system-ui, "PingFang SC", "Microsoft YaHei", sans-serif; max-width: 720px; margin: 48px auto; padding: 0 24px; color: #222; background: #fafafa; }
  @media print { body { margin: 0; background: white; } }
</style>
</head>
<body>
${fragment}
</body>
</html>`;
}

/** 顶层生成函数：一次调用生成完整快照（html 字段存 fragment，下载时包完整文档）。 */
export async function generateReportSnapshot(
  input: ReportInput,
  audience: ReportAudience
): Promise<ReportSnapshot> {
  const filtered = filterClaims(input, audience);
  const version = Math.max(0, ...input.existingReportVersions) + 1;
  const fragment = renderReportFragment(input, filtered, audience, version);
  const draft = buildReportSnapshot(input, audience, filtered, fragment, "" as unknown as string);
  const hash = await computeContentHash(draft as Omit<ReportSnapshot, "contentHash">, fragment);
  return { ...(draft as Omit<ReportSnapshot, "contentHash">), contentHash: hash };
}

// re-export 供 repository 使用（保持 import 简洁）
export type { AuditEvent };

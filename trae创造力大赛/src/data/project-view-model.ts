import type {
  Activity,
  Claim,
  EvidenceItem,
  EvidenceVersion,
  Indicator,
  Measurement,
  Project
} from "@/domain/schemas";
import type { ConsentRecord } from "@/domain/schemas";
import type { ClaimStatus, MetricResult } from "@/domain/types";
import { calculateMetric } from "@/domain/metrics";
import { buildEffectiveConsent, isConsentEffective, type ConsentScope } from "@/domain/consent";
import { formatShortDate } from "@/lib/dates";

/** 从某项目读出的原始行（演示库与真实库同构）。 */
export interface ProjectRawData {
  project: Project;
  indicators: Indicator[];
  activities: Activity[];
  evidenceItems: EvidenceItem[];
  evidenceVersions: EvidenceVersion[];
  measurements: Measurement[];
  consents: ConsentRecord[];
  claims: Claim[];
}

export interface ProjectSourceView {
  evidenceVersionId: string;
  type: string;
  date: string;
  scope: string;
  text: string;
  privacyRisk: EvidenceVersion["privacyRisk"];
}

export interface ProjectClaimView {
  id: string;
  text: string;
  status: ClaimStatus;
  sources: ProjectSourceView[];
  sampleText: string;
  kind: Claim["kind"];
  evidenceStrength: Claim["evidenceStrength"];
  privacyRisk: Claim["privacyRisk"];
  reviewState: Claim["reviewState"];
  measurementIds: string[];
  /** 结论来源：AI 提取或人工整理，用于审核板统计 */
  source: Claim["source"];
}

export interface ProjectMetricView {
  indicator: Indicator;
  result: MetricResult;
  actualText: string;
  targetText: string;
  completionRate: number | undefined;
  missingEvidence: boolean;
  sourceCount: number;
}

export interface ProjectReadiness {
  confirmedCount: number;
  pendingCount: number;
  missingAuthCount: number;
  needEvidenceCount: number;
  highRiskCount: number;
  excludedCount: number;
  toConfirmCount: number;
  missingEvidenceIndicatorCount: number;
}

export interface ProjectAppendixItem {
  code: string;
  evidenceVersionId: string;
  label: string;
  date: string;
  scope: string;
}

export interface ProjectReportView {
  included: ProjectClaimView[];
  appendix: ProjectAppendixItem[];
}

export interface ProjectViewModel {
  project: Project;
  indicators: Indicator[];
  activities: Activity[];
  evidenceItems: EvidenceItem[];
  evidenceVersions: EvidenceVersion[];
  measurements: Measurement[];
  consents: ConsentRecord[];
  claimViews: ProjectClaimView[];
  metricViews: ProjectMetricView[];
  readiness: ProjectReadiness;
  publicReport: ProjectReportView;
  internalReport: ProjectReportView;
}

function scopeLabel(version: EvidenceVersion, consentMap: Map<string, boolean>): string {
  if (version.privacyRisk === "high") {
    return "仅限内部 · 高风险";
  }
  if (!isConsentEffective(consentMap, version.id, "public_report")) {
    return "仅限内部";
  }
  return "可用于公开报告";
}

/** 由领域状态 + 隐私风险 + 公开授权推导界面展示状态。 */
function deriveClaimStatus(claim: Claim, consentMap: Map<string, boolean>): ClaimStatus {
  if (claim.reviewState === "approved") {
    return "confirmed";
  }
  if (claim.reviewState === "rejected") {
    return "excluded";
  }
  if (claim.reviewState === "stale") {
    return "need-evidence";
  }
  if (claim.privacyRisk === "high") {
    return "high-risk";
  }
  const allPublicAuthorized = claim.citations.every((citation) =>
    isConsentEffective(consentMap, citation.evidenceVersionId, "public_report")
  );
  if (!allPublicAuthorized) {
    return "missing-auth";
  }
  return "pending";
}

function fmtNum(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

function fmtPct(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

function buildMetricView(indicator: Indicator, result: MetricResult): ProjectMetricView {
  let actualText: string;
  if (result.missingEvidence) {
    actualText = "未记录";
  } else if (indicator.aggregation === "ratio") {
    if (result.actualValue === undefined) {
      actualText = "无法计算";
    } else {
      actualText = `${result.numerator} / ${result.denominator} · ${fmtPct(result.actualValue)}`;
    }
  } else {
    actualText = `${fmtNum(result.actualValue ?? 0)} ${indicator.unit}`;
  }

  let targetText = "";
  if (indicator.targetValue > 0) {
    targetText =
      indicator.aggregation === "ratio"
        ? `目标 ${fmtPct(indicator.targetValue)}`
        : `目标 ${fmtNum(indicator.targetValue)} ${indicator.unit}`;
  }

  return {
    indicator,
    result,
    actualText,
    targetText,
    completionRate: result.completionRate,
    missingEvidence: result.missingEvidence,
    sourceCount: result.sourceActivityIds.length
  };
}

/** 报告收录规则：仅 approved、非 high 风险、且被引用证据对该受众授权有效。 */
function isIncludedForAudience(
  view: ProjectClaimView,
  audience: "public" | "internal",
  consentMap: Map<string, boolean>
): boolean {
  if (view.reviewState !== "approved" || view.privacyRisk === "high") {
    return false;
  }
  const scope: ConsentScope = audience === "public" ? "public_report" : "internal_report";
  return view.sources.every((source) =>
    isConsentEffective(consentMap, source.evidenceVersionId, scope)
  );
}

function buildAppendix(
  included: ProjectClaimView[],
  audience: "public" | "internal",
  consentMap: Map<string, boolean>
): ProjectAppendixItem[] {
  const scope: ConsentScope = audience === "public" ? "public_report" : "internal_report";
  const seen = new Set<string>();
  const items: ProjectAppendixItem[] = [];
  for (const view of included) {
    for (const source of view.sources) {
      if (seen.has(source.evidenceVersionId)) {
        continue;
      }
      if (!isConsentEffective(consentMap, source.evidenceVersionId, scope)) {
        continue;
      }
      seen.add(source.evidenceVersionId);
      items.push({
        code: `S-${String(items.length + 1).padStart(2, "0")}`,
        evidenceVersionId: source.evidenceVersionId,
        label: source.type,
        date: source.date,
        scope: source.scope
      });
    }
  }
  return items;
}

/** 纯函数：把原始行推导为页面消费的视图模型。无副作用、不依赖 React/Dexie。 */
export function buildProjectViewModel(
  raw: ProjectRawData,
  extraClaimViews: ProjectClaimView[] = []
): ProjectViewModel {
  const consentMap = buildEffectiveConsent(raw.consents);

  const versionsById = new Map(raw.evidenceVersions.map((v) => [v.id, v]));
  const itemByVersionId = new Map<string, EvidenceItem>();
  for (const item of raw.evidenceItems) {
    itemByVersionId.set(item.currentVersionId, item);
  }
  const measurementsById = new Map(raw.measurements.map((m) => [m.id, m]));

  const toSourceView = (versionId: string): ProjectSourceView | null => {
    const version = versionsById.get(versionId);
    if (!version) {
      return null;
    }
    const item = itemByVersionId.get(versionId);
    return {
      evidenceVersionId: versionId,
      type: item?.label ?? "来源",
      date: formatShortDate(version.capturedAt),
      scope: scopeLabel(version, consentMap),
      text: version.textContent ?? "",
      privacyRisk: version.privacyRisk
    };
  };

  const toClaimView = (claim: Claim): ProjectClaimView => {
    const sources = claim.citations
      .map((citation) => toSourceView(citation.evidenceVersionId))
      .filter((s): s is ProjectSourceView => s !== null);

    let sampleText = "—";
    if (claim.measurementIds.length > 0) {
      const sampleSizes = claim.measurementIds
        .map((id) => measurementsById.get(id)?.sampleSize)
        .filter((n): n is number => typeof n === "number");
      const total = sampleSizes.reduce((sum, n) => sum + n, 0);
      sampleText = sampleSizes.length > 0 ? `${total} 人` : "未记录";
    }

    return {
      id: claim.id,
      text: claim.statement,
      status: deriveClaimStatus(claim, consentMap),
      sources,
      sampleText,
      kind: claim.kind,
      evidenceStrength: claim.evidenceStrength,
      privacyRisk: claim.privacyRisk,
      reviewState: claim.reviewState,
      measurementIds: claim.measurementIds,
      source: claim.source
    };
  };

  const claimViews: ProjectClaimView[] = raw.claims.map(toClaimView);
  const allViews = [...claimViews, ...extraClaimViews];

  const metricViews = raw.indicators
    .slice()
    .sort((a, b) => (a.level < b.level ? -1 : a.level > b.level ? 1 : 0))
    .map((indicator) =>
      buildMetricView(indicator, calculateMetric(indicator, raw.measurements, raw.activities))
    );

  const count = (predicate: (v: ProjectClaimView) => boolean) => allViews.filter(predicate).length;

  const readiness: ProjectReadiness = {
    confirmedCount: count((v) => v.status === "confirmed"),
    pendingCount: count((v) => v.status === "pending"),
    missingAuthCount: count((v) => v.status === "missing-auth"),
    needEvidenceCount: count((v) => v.status === "need-evidence"),
    highRiskCount: count((v) => v.status === "high-risk"),
    excludedCount: count((v) => v.status === "excluded"),
    toConfirmCount: count(
      (v) => v.status === "pending" || v.status === "missing-auth" || v.status === "high-risk"
    ),
    missingEvidenceIndicatorCount: metricViews.filter((m) => m.missingEvidence).length
  };

  const publicIncluded = claimViews.filter((v) => isIncludedForAudience(v, "public", consentMap));
  const internalIncluded = claimViews.filter((v) =>
    isIncludedForAudience(v, "internal", consentMap)
  );

  return {
    project: raw.project,
    indicators: raw.indicators,
    activities: raw.activities.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    evidenceItems: raw.evidenceItems,
    evidenceVersions: raw.evidenceVersions,
    measurements: raw.measurements,
    consents: raw.consents,
    claimViews: allViews,
    metricViews,
    readiness,
    publicReport: {
      included: publicIncluded,
      appendix: buildAppendix(publicIncluded, "public", consentMap)
    },
    internalReport: {
      included: internalIncluded,
      appendix: buildAppendix(internalIncluded, "internal", consentMap)
    }
  };
}

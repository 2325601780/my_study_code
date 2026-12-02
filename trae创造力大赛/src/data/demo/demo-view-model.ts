import {
  buildProjectViewModel,
  type ProjectAppendixItem,
  type ProjectClaimView,
  type ProjectMetricView,
  type ProjectRawData,
  type ProjectReadiness,
  type ProjectReportView,
  type ProjectSourceView,
  type ProjectViewModel
} from "@/data/project-view-model";
import type { DemoGap } from "./demo-data";

/** 演示库与真实库同构，类型别名仅为保留历史导入名。 */
export type DemoRawData = ProjectRawData;
export type DemoSourceView = ProjectSourceView;
export type DemoClaimView = ProjectClaimView;
export type DemoMetricView = ProjectMetricView;
export type DemoReadiness = ProjectReadiness;
export type DemoAppendixItem = ProjectAppendixItem;
export type DemoReportView = ProjectReportView;
export type DemoViewModel = ProjectViewModel;

/** 演示专属的「待补证」缺口作为额外结论视图注入（不持久化）。 */
function gapToView(gap: DemoGap): ProjectClaimView {
  return {
    id: gap.id,
    text: gap.statement,
    status: "need-evidence",
    sources: [],
    sampleText: "未记录",
    kind: "observation",
    evidenceStrength: "record",
    privacyRisk: "none",
    reviewState: "pending",
    measurementIds: [],
    source: "ai"
  };
}

/** 演示视图模型：在通用构建基础上注入缺口项。 */
export function buildDemoViewModel(raw: DemoRawData, gaps: DemoGap[]): DemoViewModel {
  return buildProjectViewModel(raw, gaps.map(gapToView));
}

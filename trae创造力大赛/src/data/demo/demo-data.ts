import type {
  Activity,
  Claim,
  ConsentRecord,
  EvidenceItem,
  EvidenceVersion,
  Indicator,
  Measurement,
  Project
} from "@/domain/schemas";

/**
 * 固定「银龄数字课堂」合成示例数据。
 * 这是契约要求保留的演示样本，集中在数据层；页面不再硬编码。
 * DB 实体由 seed 写入演示库；gaps 与报告文案无对应表，保留在内存中。
 */

const DEMO_HASH = "0".repeat(64);

// ---- 固定 ID（演示数据稳定可复算） ----
const P = "11111111-1111-4111-8111-1111111111a1";
const I_SVC = "11111111-1111-4111-8111-1111111111b1";
const I_HRS = "11111111-1111-4111-8111-1111111111b2";
const I_VID = "11111111-1111-4111-8111-1111111111b3";
const I_REG = "11111111-1111-4111-8111-1111111111b4";
const A1 = "11111111-1111-4111-8111-1111111111c1";
const A2 = "11111111-1111-4111-8111-1111111111c2";
const A3 = "11111111-1111-4111-8111-1111111111c3";

const E_SUMMARY = "11111111-1111-4111-8111-1111111111d1";
const V_SUMMARY = "11111111-1111-4111-8111-1111111111e1";
const E_MEAS = "11111111-1111-4111-8111-1111111111d2";
const V_MEAS = "11111111-1111-4111-8111-1111111111e2";
const E_TEST_PUB = "11111111-1111-4111-8111-1111111111d3";
const V_TEST_PUB = "11111111-1111-4111-8111-1111111111e3";
const E_TEST_INT = "11111111-1111-4111-8111-1111111111d4";
const V_TEST_INT = "11111111-1111-4111-8111-1111111111e4";
const E_PHOTO = "11111111-1111-4111-8111-1111111111d5";
const V_PHOTO = "11111111-1111-4111-8111-1111111111e5";

const M_SVC_A1 = "11111111-1111-4111-8111-1111111111f1";
const M_SVC_A2 = "11111111-1111-4111-8111-1111111111f2";
const M_SVC_A3 = "11111111-1111-4111-8111-1111111111f3";
const M_HRS_A1 = "11111111-1111-4111-8111-1111111111f4";
const M_HRS_A2 = "11111111-1111-4111-8111-1111111111f5";
const M_HRS_A3 = "11111111-1111-4111-8111-1111111111f6";
const M_VID_A3 = "11111111-1111-4111-8111-1111111111f7";

const C1 = "11111111-1111-4111-8111-111111111191";
const C2 = "11111111-1111-4111-8111-111111111192";
const C3 = "11111111-1111-4111-8111-111111111193";
const C4 = "11111111-1111-4111-8111-111111111194";
const C5 = "11111111-1111-4111-8111-111111111195";

const T = {
  project: "2026-11-01T00:00:00.000Z",
  update: "2026-12-01T08:00:00.000Z",
  a1: "2026-11-07T09:00:00.000Z",
  a2: "2026-11-14T09:00:00.000Z",
  a3: "2026-11-21T09:00:00.000Z"
} as const;

export const demoProject: Project = {
  id: P,
  schemaVersion: 1,
  name: "银龄数字课堂",
  organizationName: "向阳社区",
  problem: "长者不敢操作智能设备，遇到视频通话和挂号会放弃。",
  goal: "让社区长者在三次陪伴课堂后，能独立完成视频通话和线上挂号。",
  changeHypothesis:
    "陪伴课堂之后，长者能在没有志愿者提示的情况下独立发起视频通话。",
  beneficiaryGroup: "社区长者",
  startDate: "2026-11-01T00:00:00.000Z",
  endDate: "2026-12-05T00:00:00.000Z",
  status: "active",
  createdAt: T.project,
  updatedAt: T.update
};

export const demoIndicators: Indicator[] = [
  {
    id: I_SVC,
    projectId: P,
    name: "服务长者",
    level: "output",
    aggregation: "cumulative",
    unit: "人",
    targetValue: 10,
    required: true,
    methodNote: "3 场活动签到去重",
    createdAt: T.project,
    updatedAt: T.update
  },
  {
    id: I_HRS,
    projectId: P,
    name: "志愿时长",
    level: "output",
    aggregation: "cumulative",
    unit: "小时",
    targetValue: 0,
    required: false,
    methodNote: "志愿者记录累计",
    createdAt: T.project,
    updatedAt: T.update
  },
  {
    id: I_VID,
    projectId: P,
    name: "独立完成视频通话",
    level: "outcome",
    aggregation: "ratio",
    unit: "%",
    targetValue: 0.7,
    required: true,
    methodNote: "行前与行后各做一次独立任务观察",
    createdAt: T.project,
    updatedAt: T.update
  },
  {
    id: I_REG,
    projectId: P,
    name: "线上挂号独立完成",
    level: "outcome",
    aggregation: "ratio",
    unit: "%",
    targetValue: 0.7,
    required: false,
    methodNote: "待行后测量",
    createdAt: T.project,
    updatedAt: T.update
  }
];

export const demoActivities: Activity[] = [
  {
    id: A1,
    projectId: P,
    title: "通讯录与视频通话",
    date: T.a1,
    description: "志愿者一对一陪同学员完成一次视频通话。",
    participantCount: 6,
    volunteerCount: 3,
    volunteerHours: 8,
    beneficiaryCount: 6,
    status: "complete",
    createdAt: T.a1,
    updatedAt: T.a1
  },
  {
    id: A2,
    projectId: P,
    title: "线上挂号练习",
    date: T.a2,
    description: "在社区活动室模拟线上挂号流程。",
    participantCount: 6,
    volunteerCount: 2,
    volunteerHours: 8,
    beneficiaryCount: 6,
    status: "complete",
    createdAt: T.a2,
    updatedAt: T.a2
  },
  {
    id: A3,
    projectId: P,
    title: "一起完成一次真实操作",
    date: T.a3,
    description: "陪伴长者完成一次真实的视频通话。",
    participantCount: 5,
    volunteerCount: 2,
    volunteerHours: 8,
    beneficiaryCount: 5,
    status: "complete",
    createdAt: T.a3,
    updatedAt: T.a3
  }
];

const evidenceItems: EvidenceItem[] = [
  { id: E_SUMMARY, activityId: A3, sourceType: "organizer", label: "活动日志", currentVersionId: V_SUMMARY, createdAt: T.a3 },
  { id: E_MEAS, activityId: A3, sourceType: "organizer", label: "测量记录", currentVersionId: V_MEAS, createdAt: T.a3 },
  { id: E_TEST_PUB, activityId: A3, sourceType: "organizer", label: "活动日志", currentVersionId: V_TEST_PUB, createdAt: T.a3 },
  { id: E_TEST_INT, activityId: A3, sourceType: "organizer", label: "活动日志", currentVersionId: V_TEST_INT, createdAt: T.a3 },
  { id: E_PHOTO, activityId: A1, sourceType: "organizer", label: "照片", currentVersionId: V_PHOTO, createdAt: T.a1 }
];

const evidenceVersions: EvidenceVersion[] = [
  {
    id: V_SUMMARY,
    evidenceId: E_SUMMARY,
    version: 1,
    textContent: "11 月 7 日、14 日、21 日三场活动记录均已保存，共 24 小时志愿时长。",
    privacyRisk: "none",
    contentHash: DEMO_HASH,
    capturedAt: T.a3
  },
  {
    id: V_MEAS,
    evidenceId: E_MEAS,
    version: 1,
    textContent: "行前任务 5 人完成；行后任务 5 人完成。8 人可在无人提示下发起视频通话。",
    privacyRisk: "none",
    contentHash: DEMO_HASH,
    capturedAt: T.a3
  },
  {
    id: V_TEST_PUB,
    evidenceId: E_TEST_PUB,
    version: 1,
    textContent: "王阿姨第一次自己拨通孙女的视频电话。她在通讯录中找到了联系人，并按下了视频按钮。",
    privacyRisk: "low",
    contentHash: DEMO_HASH,
    capturedAt: T.a3
  },
  {
    id: V_TEST_INT,
    evidenceId: E_TEST_INT,
    version: 1,
    textContent: "王阿姨第一次自己拨通孙女的视频电话。她在通讯录中找到了联系人，并按下了视频按钮。",
    privacyRisk: "low",
    contentHash: DEMO_HASH,
    capturedAt: T.a3
  },
  {
    id: V_PHOTO,
    evidenceId: E_PHOTO,
    version: 1,
    textContent: "照片中可见手机号。公开成果卡将隐藏原图。",
    privacyRisk: "high",
    contentHash: DEMO_HASH,
    capturedAt: T.a1
  }
];

const measurements: Measurement[] = [
  mkMeas(M_SVC_A1, I_SVC, A1, 4),
  mkMeas(M_SVC_A2, I_SVC, A2, 4),
  mkMeas(M_SVC_A3, I_SVC, A3, 4),
  mkMeas(M_HRS_A1, I_HRS, A1, 8),
  mkMeas(M_HRS_A2, I_HRS, A2, 8),
  mkMeas(M_HRS_A3, I_HRS, A3, 8),
  {
    id: M_VID_A3,
    indicatorId: I_VID,
    activityId: A3,
    revision: 1,
    status: "current",
    value: 0.8,
    numerator: 8,
    denominator: 10,
    sampleSize: 10,
    methodNote: "行前与行后各做一次独立任务观察",
    evidenceVersionIds: [V_MEAS],
    createdAt: T.a3
  }
];

function mkMeas(id: string, indicatorId: string, activityId: string, value: number): Measurement {
  return {
    id,
    indicatorId,
    activityId,
    revision: 1,
    status: "current",
    value,
    methodNote: "",
    evidenceVersionIds: [],
    createdAt: T.a3
  };
}

const consentRecords: ConsentRecord[] = [
  consent(V_SUMMARY, "public_report", "granted"),
  consent(V_SUMMARY, "internal_report", "granted"),
  consent(V_MEAS, "public_report", "granted"),
  consent(V_MEAS, "internal_report", "granted"),
  consent(V_TEST_PUB, "public_report", "granted"),
  consent(V_TEST_PUB, "internal_report", "granted"),
  consent(V_TEST_INT, "internal_report", "granted"),
  consent(V_PHOTO, "internal_report", "granted")
];

function consent(versionId: string, scope: ConsentRecord["scope"], status: ConsentRecord["status"]): ConsentRecord {
  return {
    id: `11111111-1111-4111-8111-${scope === "public_report" ? "9" : "8"}${versionId.slice(-11)}`,
    subjectRefType: "evidence_version",
    subjectRefId: versionId,
    subjectType: "adult_beneficiary",
    scope,
    status,
    recordedAt: T.a3
  };
}

export const demoClaims: Claim[] = [
  {
    id: C1,
    activityId: A3,
    revision: 1,
    kind: "observation",
    statement: "三场数字课堂已经完成。",
    citations: [{ evidenceVersionId: V_SUMMARY, quote: "三场活动记录均已保存" }],
    measurementIds: [],
    evidenceStrength: "record",
    privacyRisk: "none",
    reviewState: "approved",
    source: "ai",
    createdAt: T.a3,
    reviewedAt: T.update
  },
  {
    id: C2,
    activityId: A3,
    revision: 1,
    kind: "measured_outcome",
    statement: "8 / 10 位参与者能独立完成视频通话。",
    citations: [
      { evidenceVersionId: V_MEAS, quote: "8 人可在无人提示下发起视频通话" },
      { evidenceVersionId: V_TEST_PUB, quote: "王阿姨第一次自己拨通孙女的视频电话" }
    ],
    measurementIds: [M_VID_A3],
    evidenceStrength: "measured",
    privacyRisk: "none",
    reviewState: "approved",
    source: "ai",
    createdAt: T.a3,
    reviewedAt: T.update
  },
  {
    id: C3,
    activityId: A3,
    revision: 1,
    kind: "feedback",
    statement: "“以前总怕按错，现在能自己给孙女打视频了。”",
    citations: [{ evidenceVersionId: V_TEST_INT, quote: "王阿姨第一次自己拨通孙女的视频电话" }],
    measurementIds: [],
    evidenceStrength: "testimony",
    privacyRisk: "low",
    reviewState: "approved",
    source: "ai",
    createdAt: T.a3,
    reviewedAt: T.update
  },
  {
    id: C4,
    activityId: A3,
    revision: 1,
    kind: "feedback",
    statement: "长者课后表示愿意再参加一次类似的陪伴课堂。",
    citations: [{ evidenceVersionId: V_TEST_PUB, quote: "她在通讯录中找到了联系人" }],
    measurementIds: [],
    evidenceStrength: "testimony",
    privacyRisk: "low",
    reviewState: "pending",
    source: "ai",
    createdAt: T.a3
  },
  {
    id: C5,
    activityId: A1,
    revision: 1,
    kind: "observation",
    statement: "活动现场照片，用于宣传。",
    citations: [{ evidenceVersionId: V_PHOTO, quote: "照片中可见手机号" }],
    measurementIds: [],
    evidenceStrength: "record",
    privacyRisk: "high",
    reviewState: "pending",
    source: "ai",
    createdAt: T.a1
  }
];

/** 无对应证据的 AI 缺口（领域模型无 gaps 表，暂存内存；后续接入 AI 客户端时落库）。 */
export interface DemoGap {
  id: string;
  statement: string;
}

export const demoGaps: DemoGap[] = [
  { id: "gap-1", statement: "数字素养提升 75%。" }
];

export interface DemoSourceView {
  type: string;
  date: string;
  scope: string;
  text: string;
}

/** 报告文案（编辑性合成内容，与指标数据分离）。 */
export const demoReportCopy = {
  public: {
    title: "让长者第一次自己拨出视频通话",
    sub: (projectName: string, org: string) => `${projectName} · ${org} · 2026 年 11 月至 12 月`,
    lead:
      "三次陪伴课堂之后，我们观察长者能否独立完成视频通话和线上挂号。以下为已确认的结论与出处。"
  },
  internal: {
    summary:
      "项目围绕 10 位目标长者，在三次陪伴课堂中练习视频通话和线上挂号。本报告只收录已确认的结论；指标口径与来源见下方。",
    methodLimitations: [
      "线上挂号指标尚未完成行后测量。",
      "10 人样本不能代表全部参与者。",
      "“数字素养提升 75%”缺少前后测对照记录，未纳入结论。",
      "本报告由项目团队整理，不是第三方审计。"
    ]
  }
} as const;

export const demoSeedEntities = {
  project: demoProject,
  indicators: demoIndicators,
  activities: demoActivities,
  evidenceItems,
  evidenceVersions,
  measurements,
  consentRecords,
  claims: demoClaims
};

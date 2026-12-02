import { describe, expect, it } from "vitest";
import type { Activity, ConsentRecord } from "../../src/domain/schemas";
import {
  activityToFormState,
  formToActivityInput,
  realEmptyForm,
  type FormState
} from "../../src/components/activity/activity-form-mapper";

const VERSION_ID = "vvvvvvvv-0000-0000-0000-000000000001";
const OTHER_VERSION_ID = "vvvvvvvv-0000-0000-0000-000000000002";

function makeConsent(
  scope: ConsentRecord["scope"],
  status: ConsentRecord["status"],
  recordedAt: string,
  subjectRefId = VERSION_ID,
  suffix = "1"
): ConsentRecord {
  return {
    id: `cccccccc-0000-0000-0000-0000000000${suffix.padStart(2, "0")}`,
    subjectRefType: "evidence_version",
    subjectRefId,
    subjectType: "organization",
    scope,
    status,
    recordedAt
  };
}

const activity: Activity = {
  id: "aaaaaaaa-0000-0000-0000-000000000001",
  projectId: "pppppppp-0000-0000-0000-000000000001",
  title: "  银龄课堂第3期  ",
  date: "2026-12-01T00:00:00.000Z",
  description: "教长者用手机挂号",
  participantCount: 30,
  volunteerCount: 5,
  volunteerHours: 10,
  beneficiaryCount: 25,
  status: "complete",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z"
};

describe("activityToFormState", () => {
  it("回填基本字段并截取日期为 YYYY-MM-DD", () => {
    const form = activityToFormState(activity, "原始记录内容", [], [VERSION_ID]);
    expect(form.name).toBe("  银龄课堂第3期  ");
    expect(form.date).toBe("2026-12-01");
    expect(form.desc).toBe("教长者用手机挂号");
    expect(form.people).toBe("30");
    expect(form.vols).toBe("5");
    expect(form.hours).toBe("10");
    expect(form.benef).toBe("25");
    expect(form.rawNote).toBe("原始记录内容");
    expect(form.place).toBe("");
  });

  it("由该活动证据版本的有效同意推导授权勾选", () => {
    const consents = [
      makeConsent("public_report", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "01"),
      makeConsent("internal_report", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "02"),
      makeConsent("ai_processing", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "03"),
      makeConsent("photo_publication", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "04")
    ];
    const form = activityToFormState(activity, "", consents, [VERSION_ID]);
    expect(form.cPublic).toBe(true);
    expect(form.cInternal).toBe(true);
    expect(form.cAi).toBe(true);
    expect(form.cPhoto).toBe(true);
  });

  it("后续 revoked 覆盖先前 granted", () => {
    const consents = [
      makeConsent("public_report", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "01"),
      makeConsent("public_report", "revoked", "2026-12-01T02:00:00.000Z", VERSION_ID, "02")
    ];
    const form = activityToFormState(activity, "", consents, [VERSION_ID]);
    expect(form.cPublic).toBe(false);
  });

  it("不属于该活动证据版本的同意不计入", () => {
    const consents = [
      makeConsent("public_report", "granted", "2026-12-01T01:00:00.000Z", OTHER_VERSION_ID, "01")
    ];
    const form = activityToFormState(activity, "", consents, [VERSION_ID]);
    expect(form.cPublic).toBe(false);
  });

  it("没有证据版本时授权全为 false", () => {
    const consents = [
      makeConsent("public_report", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "01")
    ];
    const form = activityToFormState(activity, "", consents, []);
    expect(form.cAi).toBe(false);
    expect(form.cInternal).toBe(false);
    expect(form.cPublic).toBe(false);
    expect(form.cPhoto).toBe(false);
  });
});

describe("formToActivityInput", () => {
  it("trim 名称并把日期转为 ISO，数值解析", () => {
    const form: FormState = {
      ...realEmptyForm(),
      name: "  活动  ",
      date: "2026-12-01",
      place: "  向阳社区  ",
      desc: "说明",
      people: "30",
      vols: "5",
      hours: "10.5",
      benef: "25"
    };
    const input = formToActivityInput(form);
    expect(input).toEqual({
      title: "活动",
      date: "2026-12-01T00:00:00.000Z",
      description: "说明",
      place: "向阳社区",
      participantCount: 30,
      volunteerCount: 5,
      volunteerHours: 10.5,
      beneficiaryCount: 25,
      draftNote: "",
      draftConsentAi: false,
      draftConsentInternal: false,
      draftConsentPublic: false,
      draftConsentPhoto: false
    });
  });

  it("空值或负值安全回退为 0", () => {
    const form: FormState = {
      ...realEmptyForm(),
      name: "X",
      date: "2026-12-01",
      people: "",
      vols: "-3",
      hours: "abc",
      benef: "2"
    };
    const input = formToActivityInput(form);
    expect(input.participantCount).toBe(0);
    expect(input.volunteerCount).toBe(0);
    expect(input.volunteerHours).toBe(0);
    expect(input.beneficiaryCount).toBe(2);
  });
});

describe("活动表单往返映射", () => {
  it("activity → form → input 保留关键字段", () => {
    const form = activityToFormState(activity, "note", [], []);
    const input = formToActivityInput(form);
    expect(input.title).toBe("银龄课堂第3期");
    expect(input.date).toBe("2026-12-01T00:00:00.000Z");
    expect(input.description).toBe("教长者用手机挂号");
    expect(input.participantCount).toBe(30);
    expect(input.volunteerHours).toBe(10);
  });
});

describe("草稿字段持久化与回填", () => {
  it("formToActivityInput 带出草稿原始记录与授权勾选", () => {
    const form: FormState = {
      ...realEmptyForm(),
      name: "活动",
      date: "2026-12-01",
      rawNote: "王阿姨拨通了视频电话",
      cAi: true,
      cInternal: true,
      cPublic: false,
      cPhoto: false
    };
    const input = formToActivityInput(form);
    expect(input.draftNote).toBe("王阿姨拨通了视频电话");
    expect(input.draftConsentAi).toBe(true);
    expect(input.draftConsentInternal).toBe(true);
    expect(input.draftConsentPublic).toBe(false);
    expect(input.draftConsentPhoto).toBe(false);
  });

  it("未完成草稿（无证据版本）回填时使用 draftNote 与 draftConsent*", () => {
    const draft: Activity = {
      ...activity,
      status: "draft",
      draftNote: "草稿中的原始记录",
      draftConsentAi: true,
      draftConsentInternal: false,
      draftConsentPublic: true,
      draftConsentPhoto: false
    };
    const form = activityToFormState(draft, "", [], []);
    expect(form.rawNote).toBe("草稿中的原始记录");
    expect(form.cAi).toBe(true);
    expect(form.cInternal).toBe(false);
    expect(form.cPublic).toBe(true);
    expect(form.cPhoto).toBe(false);
  });

  it("已完成活动（有证据版本）优先用证据文本与同意，忽略草稿字段", () => {
    const completed: Activity = {
      ...activity,
      status: "complete",
      draftNote: "不应被使用的旧草稿",
      draftConsentAi: false,
      draftConsentInternal: false,
      draftConsentPublic: false,
      draftConsentPhoto: false
    };
    const consents = [
      makeConsent("public_report", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "01"),
      makeConsent("ai_processing", "granted", "2026-12-01T01:00:00.000Z", VERSION_ID, "02")
    ];
    const form = activityToFormState(completed, "证据中的原文", consents, [VERSION_ID]);
    expect(form.rawNote).toBe("证据中的原文");
    expect(form.cAi).toBe(true);
    expect(form.cPublic).toBe(true);
    expect(form.cInternal).toBe(false);
  });
});

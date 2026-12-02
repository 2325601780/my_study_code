import type { Activity, ConsentRecord } from "@/domain/schemas";
import type { NewActivityInput } from "@/data/repositories/activity-repository";
import { buildEffectiveConsent, isConsentEffective, type ConsentScope } from "@/domain/consent";

/**
 * 活动录入表单状态。单一映射层：表单 ↔ 领域输入的转换全部集中在此，
 * 组件不直接序列化 UI 状态，默认值与空值语义也在此统一。
 */
export type FormState = {
  name: string;
  date: string;
  place: string;
  desc: string;
  people: string;
  vols: string;
  hours: string;
  benef: string;
  rawNote: string;
  metric: string;
  numer: string;
  denom: string;
  sampleN: string;
  methodNote: string;
  cAi: boolean;
  cInternal: boolean;
  cPublic: boolean;
  cPhoto: boolean;
};

function shanghaiDateInput(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

export function realEmptyForm(): FormState {
  return {
    name: "",
    date: shanghaiDateInput(),
    place: "",
    desc: "",
    people: "",
    vols: "",
    hours: "",
    benef: "",
    rawNote: "",
    metric: "",
    numer: "",
    denom: "",
    sampleN: "",
    methodNote: "",
    cAi: false,
    cInternal: false,
    cPublic: false,
    cPhoto: false
  };
}

const toInt = (v: string) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const toNum = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const toIsoDate = (dateInput: string) => `${dateInput}T00:00:00.000Z`;

/**
 * 表单 → 创建/更新活动的领域输入。
 * 活动基本字段 + 草稿态暂存的原始记录与授权勾选（后者在活动完成时物化为证据/同意）。
 */
export function formToActivityInput(form: FormState): NewActivityInput {
  return {
    title: form.name.trim(),
    date: toIsoDate(form.date),
    description: form.desc,
    place: form.place.trim(),
    participantCount: toInt(form.people),
    volunteerCount: toInt(form.vols),
    volunteerHours: toNum(form.hours),
    beneficiaryCount: toInt(form.benef),
    draftNote: form.rawNote,
    draftConsentAi: form.cAi,
    draftConsentInternal: form.cInternal,
    draftConsentPublic: form.cPublic,
    draftConsentPhoto: form.cPhoto
  };
}

/** 取活动日期的 YYYY-MM-DD 部分，回填到 date input。 */
function dateInputValue(isoDate: string): string {
  return isoDate.slice(0, 10);
}

/**
 * 已有活动 → 表单状态（打开/续编时回填）。
 * - 基本字段来自活动实体；
 * - 原始记录：有证据版本时取证据文本（多条以空行拼接），否则回退到草稿暂存的 draftNote；
 * - 授权勾选：有证据版本时由该活动证据版本的有效同意推导（任一版本有效即视为已授权），
 *   否则回退到草稿暂存的 draftConsent*（未完成活动的授权尚未物化为同意记录）。
 */
export function activityToFormState(
  activity: Activity,
  rawNote: string,
  consents: ConsentRecord[],
  evidenceVersionIds: string[]
): FormState {
  const hasEvidence = evidenceVersionIds.length > 0;
  const consentMap = buildEffectiveConsent(consents);
  const effective = (scope: ConsentScope) =>
    evidenceVersionIds.some((id) => isConsentEffective(consentMap, id, scope));

  return {
    name: activity.title,
    date: dateInputValue(activity.date),
    place: activity.place ?? "",
    desc: activity.description,
    people: String(activity.participantCount),
    vols: String(activity.volunteerCount),
    hours: String(activity.volunteerHours),
    benef: String(activity.beneficiaryCount),
    rawNote: rawNote || activity.draftNote || "",
    metric: "",
    numer: "",
    denom: "",
    sampleN: "",
    methodNote: "",
    cAi: hasEvidence ? effective("ai_processing") : Boolean(activity.draftConsentAi),
    cInternal: hasEvidence ? effective("internal_report") : Boolean(activity.draftConsentInternal),
    cPublic: hasEvidence ? effective("public_report") : Boolean(activity.draftConsentPublic),
    cPhoto: hasEvidence ? effective("photo_publication") : Boolean(activity.draftConsentPhoto)
  };
}

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import ui from "@/components/ui/ui.module.css";
import { Toast, useToast } from "@/components/ui/primitives";
import styles from "./activity-capture-page.module.css";
import { localDb } from "@/data/db";
import { useProject } from "@/hooks/use-project";
import { useAutosave } from "@/hooks/use-autosave";
import {
  completeActivity,
  createActivity,
  updateActivity
} from "@/data/repositories/activity-repository";
import { createEvidence, saveMediaAsset } from "@/data/repositories/evidence-repository";
import { grantConsent } from "@/data/repositories/consent-repository";
import { isDomainError } from "@/domain/errors";
import type { Activity } from "@/domain/schemas";
import { routes } from "@/lib/routes";
import { processImage, type ProcessedImage } from "@/lib/media";
import {
  activityToFormState,
  formToActivityInput,
  realEmptyForm,
  type FormState
} from "./activity-form-mapper";

const DRAFT_KEY = "impacttrace-demo-activity-draft";

const DEMO_DEFAULT_FORM: FormState = {
  name: "第三场：一起完成一次真实操作",
  date: "2026-11-21",
  place: "向阳社区活动室",
  desc: "志愿者一对一陪同学员完成一次视频通话。",
  people: "5",
  vols: "2",
  hours: "8",
  benef: "5",
  rawNote:
    "王阿姨第一次自己拨通孙女的视频电话。她在通讯录中找到了联系人，并按下了视频按钮。",
  metric: "能独立完成视频通话",
  numer: "8",
  denom: "10",
  sampleN: "10",
  methodNote: "行前与行后各做一次独立任务观察，记录是否无人提示完成视频通话。",
  cAi: true,
  cInternal: true,
  cPublic: true,
  cPhoto: false
};

interface Props {
  mode: "demo" | "real";
  projectId?: string;
  activityId?: string;
}

function loadDraft(): FormState {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) {
      return DEMO_DEFAULT_FORM;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return DEMO_DEFAULT_FORM;
    }
    return { ...DEMO_DEFAULT_FORM, ...(parsed as Partial<FormState>) };
  } catch {
    return DEMO_DEFAULT_FORM;
  }
}

function calculatePreview(numer: string, denom: string): string {
  const n = Number(numer);
  const d = Number(denom);
  if (numer.trim() === "" || denom.trim() === "" || Number.isNaN(n) || Number.isNaN(d)) {
    return "请填写分子和分母";
  }
  if (d <= 0) {
    return "无法计算";
  }
  return `${n} / ${d} = ${Math.round((n / d) * 100)}%`;
}

export function ActivityCapturePage({ mode, projectId, activityId }: Props) {
  const isReal = mode === "real";
  const real = useProject(isReal ? projectId : undefined, localDb);
  const [form, setForm] = useState<FormState>(isReal ? realEmptyForm : loadDraft);
  const [photo, setPhoto] = useState<File | null>(null);
  const [processedImage, setProcessedImage] = useState<ProcessedImage | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [demoSaveState, setDemoSaveState] = useState<"ok" | "busy" | "fail">("ok");
  const [message, setMessage] = useState("");
  const [finished, setFinished] = useState(false);
  const [draftCreated, setDraftCreated] = useState(false);
  const draftIdRef = useRef<string | null>(null);
  const { message: toast, show } = useToast();
  const isFirstRender = useRef(true);
  const [loadedActivityId, setLoadedActivityId] = useState<string | null>(null);
  // 已加载的 loadKey：防止 real 重渲染时重复回填覆盖用户正在输入的内容
  const loadedRef = useRef<string | null>(null);

  // 演示模式：草稿存 localStorage（保持原有体验）
  useEffect(() => {
    if (isReal) {
      return;
    }
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setDemoSaveState("busy");
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
        setDemoSaveState("ok");
      } catch {
        setDemoSaveState("fail");
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [form, isReal]);

  // 真实模式：打开已有活动则回填；新建时若存在未完成草稿则续编。
  useEffect(() => {
    if (!isReal || !real) {
      return;
    }
    const loadKey = activityId ?? "__new__";
    if (loadedRef.current === loadKey) {
      return;
    }
    let target: Activity | undefined;
    if (activityId) {
      target = real.activities.find((a) => a.id === activityId);
    } else {
      const drafts = real.activities.filter((a) => a.status === "draft");
      target = drafts.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
    }
    loadedRef.current = loadKey;
    if (!target) {
      return;
    }
    const items = real.evidenceItems.filter((e) => e.activityId === target!.id);
    const versionIds = items.map((i) => i.currentVersionId);
    const rawNote = real.evidenceVersions
      .filter((v) => versionIds.includes(v.id))
      .map((v) => v.textContent ?? "")
      .filter((t) => t.trim() !== "")
      .join("\n\n");
    setForm(activityToFormState(target, rawNote, real.consents, versionIds));
    draftIdRef.current = target.id;
    setDraftCreated(true);
    setLoadedActivityId(target.id);
  }, [isReal, real, activityId]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // 真实模式：自动保存到本地库（懒创建草稿，无标题时不写）
  const saveReal = useCallback(
    async (value: FormState) => {
      if (!isReal || !projectId) {
        return;
      }
      if (!value.name.trim()) {
        return;
      }
      const input = formToActivityInput(value);
      try {
        if (!draftIdRef.current) {
          const created = await createActivity(localDb, projectId, input);
          draftIdRef.current = created.id;
          setDraftCreated(true);
        } else {
          await updateActivity(localDb, projectId, draftIdRef.current, input);
        }
      } catch (error) {
        if (isDomainError(error)) {
          throw error;
        }
        throw new Error("保存失败，请重试");
      }
    },
    [isReal, projectId]
  );
  const autosave = useAutosave(form, saveReal, 800);

  // 右侧篮子：real 模式显示本场活动已记录的 current 测量数（在项目页按活动记录）。
  const currentActivityId = loadedActivityId ?? draftIdRef.current;
  const realMeasurementCount =
    isReal && real && currentActivityId
      ? real.measurements.filter(
          (m) => m.activityId === currentActivityId && m.status === "current"
        ).length
      : 0;

  const consentCount = [form.cAi, form.cInternal, form.cPublic, form.cPhoto].filter(Boolean).length;

  const saveDraft = () => {
    if (isReal) {
      autosave.flush().then(() => {
        setMessage(draftCreated ? "草稿已保存到本机。" : "请先填写活动名称，才能保存草稿。");
      });
      return;
    }
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      setDemoSaveState("ok");
      setMessage("草稿已保存到本机。");
    } catch {
      setDemoSaveState("fail");
      setMessage("草稿未能写入本机存储。");
    }
  };

  const finishReal = async () => {
    await autosave.flush();
    if (!draftIdRef.current || !projectId) {
      setMessage("请先填写活动名称，创建草稿后再完成。");
      return;
    }
    if (!form.rawNote.trim()) {
      setMessage("完成活动需要至少一条证据，请先填写原始记录。");
      return;
    }
    if (!form.cPublic && !form.cInternal) {
      setMessage("完成记录需要至少一项授权。请勾选授权后再完成。");
      return;
    }
    try {
      const { version } = await createEvidence(localDb, projectId, draftIdRef.current, {
        sourceType: "organizer",
        label: "活动原始记录",
        version: { textContent: form.rawNote.trim(), privacyRisk: "none" }
      });
      if (form.cAi) {
        await grantConsent(localDb, {
          subjectRefType: "evidence_version",
          subjectRefId: version.id,
          subjectType: "organization",
          scope: "ai_processing"
        });
      }
      if (form.cInternal) {
        await grantConsent(localDb, {
          subjectRefType: "evidence_version",
          subjectRefId: version.id,
          subjectType: "organization",
          scope: "internal_report"
        });
      }
      if (form.cPublic) {
        await grantConsent(localDb, {
          subjectRefType: "evidence_version",
          subjectRefId: version.id,
          subjectType: "organization",
          scope: "public_report"
        });
      }

      // 照片：先写 MediaAsset（sha256 去重），再建一条媒体证据版本
      if (processedImage) {
        const mediaAsset = await saveMediaAsset(localDb, processedImage);
        const { version: photoVersion } = await createEvidence(
          localDb,
          projectId,
          draftIdRef.current,
          {
            sourceType: "organizer",
            label: photo?.name ?? "现场照片",
            version: { mediaAssetId: mediaAsset.id, privacyRisk: "none" }
          }
        );
        // 照片的授权独立于文字证据
        if (form.cInternal) {
          await grantConsent(localDb, {
            subjectRefType: "evidence_version",
            subjectRefId: photoVersion.id,
            subjectType: "organization",
            scope: "internal_report"
          });
        }
        if (form.cPublic) {
          await grantConsent(localDb, {
            subjectRefType: "evidence_version",
            subjectRefId: photoVersion.id,
            subjectType: "organization",
            scope: "public_report"
          });
        }
        if (form.cPhoto) {
          await grantConsent(localDb, {
            subjectRefType: "evidence_version",
            subjectRefId: photoVersion.id,
            subjectType: "organization",
            scope: "photo_publication"
          });
        }
      }
      // 草稿暂存的原始记录与授权已物化为证据版本与同意记录，清空草稿字段，
      // 避免重开时与已物化的证据/同意重复或冲突。
      await updateActivity(localDb, projectId, draftIdRef.current, {
        draftNote: "",
        draftConsentAi: false,
        draftConsentInternal: false,
        draftConsentPublic: false,
        draftConsentPhoto: false
      });
      await completeActivity(localDb, projectId, draftIdRef.current);
      setFinished(true);
      setMessage("记录已完成并保存到本机。可以整理为候选结论。");
      show("活动已完成");
    } catch (error) {
      const msg = isDomainError(error)
        ? Object.values(error.fieldErrors)[0] ?? error.message
        : "完成记录失败，请重试";
      setMessage(msg);
      show(msg);
    }
  };

  const finishRecord = () => {
    if (isReal) {
      void finishReal();
      return;
    }
    if (!form.cPublic && !form.cInternal) {
      setMessage("完成记录需要至少一项授权。请勾选授权后再完成。");
      return;
    }
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      setDemoSaveState("ok");
    } catch {
      setDemoSaveState("fail");
    }
    setMessage("记录已完成并保存到本机。可以整理为候选结论。");
    setFinished(true);
  };

  const onPhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setPhoto(file);
    setProcessedImage(null);
    if (!file) return;
    setMessage("");
    if (isReal) {
      // real 模式：立即处理（校验 → Canvas 重编码去 EXIF → 缩略图 → SHA-256）
      setPhotoProcessing(true);
      processImage(file)
        .then((result) => {
          setProcessedImage(result);
          setMessage("照片已处理（已去除元数据）。");
        })
        .catch((err: Error) => {
          setPhoto(null);
          setMessage(err.message);
          show(err.message);
          event.target.value = "";
        })
        .finally(() => setPhotoProcessing(false));
    }
  };

  const statusText = isReal
    ? autosave.status === "saving"
      ? "正在保存到本机"
      : autosave.status === "error"
        ? autosave.error ?? "保存失败。记录仍留在当前页面，可以稍后重试。"
        : draftCreated
          ? "已保存到本机"
          : "未保存"
    : demoSaveState === "busy"
      ? "正在保存到本机"
      : demoSaveState === "fail"
        ? "保存失败。记录仍留在当前页面，可以导出草稿后重试。"
        : "已保存到本机";

  const busyClass = isReal
    ? autosave.status === "error"
      ? ui.statusLineErr
      : autosave.status === "saving"
        ? ui.statusLineBusy
        : ""
    : demoSaveState === "fail"
      ? ui.statusLineErr
      : demoSaveState === "busy"
        ? ui.statusLineBusy
        : "";

  if (isReal && real === null) {
    return (
      <main className="wrap">
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28 }}>项目不存在</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          <a href="#/workspace">返回工作台</a>
        </p>
      </main>
    );
  }

  const evidenceLink = isReal ? routes.projectEvidence(projectId as string) : routes.demoEvidence();

  const loadedActivity: Activity | null =
    isReal && real && loadedActivityId
      ? real.activities.find((a) => a.id === loadedActivityId) ?? null
      : null;
  const readOnly = Boolean(loadedActivity && loadedActivity.status === "complete");

  if (isReal && activityId && real && !real.activities.some((a) => a.id === activityId)) {
    return (
      <main className="wrap">
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28 }}>活动不存在</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          该活动不存在或不属于当前项目。
          <a href={routes.project(projectId as string)}>返回项目</a>
        </p>
      </main>
    );
  }

  return (
    <main className="wrap">
      <div className={ui.pageHead}>
        <div>
          <h1>{readOnly ? "查看活动" : "记录活动"}</h1>
          <p>{readOnly ? "活动已完成，以下为已保存到本机的记录。" : "先把发生的事留在本机，报告之后可以再整理。"}</p>
        </div>
        <div className={`${ui.statusLine} ${busyClass}`} aria-live="polite">
          {statusText}
        </div>
      </div>

      <div className={styles.capture}>
        <form
          className={styles.form}
          aria-label="活动记录表单"
          onSubmit={(event) => event.preventDefault()}
        >
          <fieldset disabled={readOnly} style={{ border: "none", padding: 0, margin: 0, minWidth: 0 }}>
          <section className={styles.fsec}>
            <h2>基本信息</h2>
            <div className={styles.field}>
              <label htmlFor="actName">活动名称</label>
              <input
                className={styles.input}
                id="actName"
                value={form.name}
                maxLength={80}
                onChange={(event) => update("name", event.target.value)}
              />
            </div>
            <div className={styles.formTwo}>
              <div className={styles.field}>
                <label htmlFor="actDate">日期</label>
                <input
                  className={`${styles.input} mono`}
                  id="actDate"
                  type="date"
                  value={form.date}
                  onChange={(event) => update("date", event.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="actPlace">地点</label>
                <input
                  className={styles.input}
                  id="actPlace"
                  value={form.place}
                  onChange={(event) => update("place", event.target.value)}
                />
              </div>
            </div>
            <div className={styles.field}>
              <label htmlFor="actDesc">活动说明</label>
              <input
                className={styles.input}
                id="actDesc"
                value={form.desc}
                onChange={(event) => update("desc", event.target.value)}
              />
            </div>
          </section>

          <section className={styles.fsec}>
            <h2>参与与时长</h2>
            <div className={styles.formTwo}>
              <div className={styles.field}>
                <label htmlFor="people">参与者人数</label>
                <input
                  className={`${styles.input} mono`}
                  id="people"
                  type="number"
                  inputMode="numeric"
                  value={form.people}
                  onChange={(event) => update("people", event.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="vols">志愿者人数</label>
                <input
                  className={`${styles.input} mono`}
                  id="vols"
                  type="number"
                  inputMode="numeric"
                  value={form.vols}
                  onChange={(event) => update("vols", event.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="hours">志愿时长（小时）</label>
                <input
                  className={`${styles.input} mono`}
                  id="hours"
                  type="number"
                  inputMode="numeric"
                  value={form.hours}
                  onChange={(event) => update("hours", event.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="benef">受益人数</label>
                <input
                  className={`${styles.input} mono`}
                  id="benef"
                  type="number"
                  inputMode="numeric"
                  value={form.benef}
                  onChange={(event) => update("benef", event.target.value)}
                />
              </div>
            </div>
          </section>

          <section className={styles.fsec}>
            <h2>文字证据</h2>
            <p className={styles.hint}>写原始记录，不要先写结论。</p>
            <div className={styles.field}>
              <label htmlFor="rawNote">原始记录</label>
              <textarea
                className={styles.textarea}
                id="rawNote"
                value={form.rawNote}
                maxLength={1500}
                onChange={(event) => update("rawNote", event.target.value)}
                aria-describedby="rawNoteHelp"
              />
              <span className={styles.help} id="rawNoteHelp">
                可以记下原话、观察或活动结果。完成活动至少需要一条文字证据。
              </span>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  document.getElementById("rawNote")?.focus();
                  show("请在文字框里写下另一条记录");
                }}
              >
                添加另一条记录
              </button>
            </div>
          </section>

          <section className={styles.fsec}>
            <h2>照片</h2>
            <div className={styles.drop}>
              {processedImage ? (
                <img
                  src={processedImage.thumbnailDataUri}
                  alt={photo?.name ?? "现场照片"}
                  style={{ maxWidth: 160, borderRadius: 4, display: "block" }}
                />
              ) : (
                <div className={`${styles.ph} ${photo ? styles.phHas : ""}`} aria-hidden="true">
                  {photo ? "已选择" : "未加入照片"}
                </div>
              )}
              <div>
                <label
                  className={`btn btn-secondary btn-sm ${styles.photoBtn}`}
                  htmlFor="photoInput"
                >
                  选择照片
                </label>
                <input
                  type="file"
                  id="photoInput"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={onPhotoChange}
                />
                <p className={`small muted ${styles.photoInfo}`}>
                  {photoProcessing
                    ? "正在处理照片（去除元数据）…"
                    : photo
                      ? "照片留在本机。请确认已取得公开授权，并遮挡可见的手机号。"
                      : "照片留在本机。用于公开报告前会再次检查授权。"}
                </p>
                {photo ? (
                  <div className={`row-actions ${styles.photoRow}`}>
                    <span className="mono small">{photo.name}</span>
                    {isReal && processedImage ? (
                      <span className={`${ui.tag} ${ui.stOk}`}>已去元数据</span>
                    ) : (
                      <span className={`${ui.tag} ${ui.stWarn}`}>隐私待处理</span>
                    )}
                    <button
                      type="button"
                      className="btn-text small"
                      onClick={() => {
                        setPhoto(null);
                        setProcessedImage(null);
                        const input = document.getElementById(
                          "photoInput"
                        ) as HTMLInputElement | null;
                        if (input) {
                          input.value = "";
                        }
                      }}
                    >
                      移除
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {isReal ? null : (
            <>

              <section className={styles.fsec}>
                <h2>测量</h2>
                <div className={styles.measure}>
                  <div className={styles.field}>
                    <label htmlFor="metric">指标</label>
                    <input
                      className={styles.input}
                      id="metric"
                      value={form.metric}
                      onChange={(event) => update("metric", event.target.value)}
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="numer">分子</label>
                    <input
                      className={`${styles.input} mono`}
                      id="numer"
                      type="number"
                      inputMode="numeric"
                      value={form.numer}
                      onChange={(event) => update("numer", event.target.value)}
                    />
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="denom">分母</label>
                    <input
                      className={`${styles.input} mono`}
                      id="denom"
                      type="number"
                      inputMode="numeric"
                      value={form.denom}
                      onChange={(event) => update("denom", event.target.value)}
                    />
                  </div>
                  <div className={styles.field}>
                    <span className={styles.lab}>计算预览</span>
                    <span className={styles.calc} aria-live="polite">
                      {calculatePreview(form.numer, form.denom)}
                    </span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label htmlFor="sampleN">样本量</label>
                  <input
                    className={`${styles.input} mono ${styles.shortInput}`}
                    id="sampleN"
                    type="number"
                    inputMode="numeric"
                    value={form.sampleN}
                    onChange={(event) => update("sampleN", event.target.value)}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="methodNote">方法说明</label>
                  <textarea
                    className={`${styles.textarea} ${styles.shortTextarea}`}
                    id="methodNote"
                    value={form.methodNote}
                    onChange={(event) => update("methodNote", event.target.value)}
                  />
                </div>
              </section>
            </>
          )}

          <section className={styles.fsec}>
            <h2>授权</h2>
            <div className={styles.consent}>
              <label>
                <input
                  type="checkbox"
                  checked={form.cAi}
                  onChange={(event) => update("cAi", event.target.checked)}
                />
                <span>我可以将这段文字用于 AI 整理</span>
                <span className={styles.exp}>仅在你点击「整理为候选结论」后发送。</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={form.cInternal}
                  onChange={(event) => update("cInternal", event.target.checked)}
                />
                <span>我可以将它用于内部报告</span>
                <span className={styles.exp}>内部报告不对外发布。</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={form.cPublic}
                  onChange={(event) => update("cPublic", event.target.checked)}
                />
                <span>我可以将它用于公开报告</span>
                <span className={styles.exp}>取消后，新生成的公开成果卡会排除这段内容。</span>
              </label>
              {isReal ? null : (
                <label>
                  <input
                    type="checkbox"
                    checked={form.cPhoto}
                    onChange={(event) => update("cPhoto", event.target.checked)}
                  />
                  <span>如果包含照片，我已取得公开授权</span>
                  <span className={styles.exp}>照片中可见的手机号需要先遮挡。</span>
                </label>
              )}
            </div>
            {!form.cPublic ? (
              <p className={`${ui.notice} ${ui.noticeRisk}`} role="status">
                授权已撤回。旧报告保留历史状态，新报告生成时会排除使用此授权的内容。
              </p>
            ) : null}
          </section>

          </fieldset>
          {readOnly ? (
            <div className={`row-actions ${styles.actions}`}>
              <a href={evidenceLink} className="btn btn-secondary">
                去证据审核板
              </a>
            </div>
          ) : (
            <div className={`row-actions ${styles.actions}`}>
              <button type="button" className="btn btn-secondary" onClick={saveDraft}>
                保存草稿
              </button>
              <button type="button" className="btn btn-primary" onClick={finishRecord}>
                完成记录
              </button>
              {finished ? (
                <a href={evidenceLink} className="btn btn-secondary">
                  整理为候选结论
                </a>
              ) : null}
            </div>
          )}
          <p className={`small muted ${styles.message}`} aria-live="polite">
            {message}
          </p>
        </form>

        <aside className={styles.basket} aria-label="这次记录里有什么">
          <p className={ui.asideHead}>这次记录里有什么</p>
          <div className={styles.bWrap}>
            <span className={styles.threadV} aria-hidden="true" />
            <div className={styles.bRow}>
              <span>文字</span>
              <span className="mono">{isReal ? (form.rawNote.trim() ? 1 : 0) : 2}</span>
            </div>
            <div className={styles.bRow}>
              <span>照片</span>
              <span className="mono">{photo ? 1 : 0}</span>
            </div>
            <div className={styles.bRow}>
              <span>测量</span>
              <span className="mono">{isReal ? realMeasurementCount : 1}</span>
            </div>
            <div className={styles.bRow}>
              <span>授权</span>
              <span className="mono">{consentCount}</span>
            </div>
          </div>
          {isReal ? (
            <p className={`small muted ${styles.basketNote}`}>
              数据只保存在当前浏览器。照片已自动去除元数据（EXIF/GPS）。
            </p>
          ) : (
            <>
              <p className={`small ${styles.feedbackGap}`}>
                还缺一条参与者反馈。{" "}
                <button
                  type="button"
                  className="btn-text small"
                  onClick={() => {
                    document.getElementById("rawNote")?.focus();
                    show("请在原始记录中补充参与者反馈");
                  }}
                >
                  现在补充
                </button>
              </p>
              <p className={`small muted ${styles.basketNote}`}>数据只保存在当前浏览器。</p>
            </>
          )}
        </aside>
      </div>

      {readOnly ? null : (
        <div className={styles.barMobile}>
          <button type="button" className="btn btn-secondary" onClick={saveDraft}>
            保存草稿
          </button>
          <button type="button" className="btn btn-primary" onClick={finishRecord}>
            完成记录
          </button>
        </div>
      )}

      <Toast message={toast} />
    </main>
  );
}

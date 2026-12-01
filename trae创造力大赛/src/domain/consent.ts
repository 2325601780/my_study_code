import type { ConsentRecord } from "./schemas";

export type ConsentScope = ConsentRecord["scope"];

/**
 * 同对象同用途取最新记录：granted 视为有效，后续 revoked/declined 覆盖先前授权。
 * 纯函数，不依赖 Dexie/React，供视图模型、报告过滤与 Repository 校验复用。
 */
export function buildEffectiveConsent(consents: ConsentRecord[]): Map<string, boolean> {
  const latest = new Map<string, ConsentRecord>();
  for (const consent of consents) {
    const key = `${consent.subjectRefId}:${consent.scope}`;
    const prev = latest.get(key);
    if (!prev || prev.recordedAt < consent.recordedAt) {
      latest.set(key, consent);
    }
  }
  const effective = new Map<string, boolean>();
  for (const [key, consent] of latest) {
    effective.set(key, consent.status === "granted");
  }
  return effective;
}

/** 某对象在某用途下是否当前有效授权。 */
export function isConsentEffective(
  map: Map<string, boolean>,
  subjectRefId: string,
  scope: ConsentScope
): boolean {
  return map.get(`${subjectRefId}:${scope}`) === true;
}

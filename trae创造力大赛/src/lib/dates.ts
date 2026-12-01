/** 日期展示统一使用 Asia/Shanghai。 */

const shanghaiParts = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(iso));

/** 2026-11-07 → "11-07"。 */
export function formatShortDate(iso: string): string {
  const parts = shanghaiParts(iso);
  const m = parts.find((p) => p.type === "month")?.value ?? "00";
  const d = parts.find((p) => p.type === "day")?.value ?? "00";
  return `${m}-${d}`;
}

/** 2026-11-07T09:00:00.000Z → "2026.11.07"。 */
export function formatDotDate(iso: string): string {
  const parts = shanghaiParts(iso);
  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "00";
  const d = parts.find((p) => p.type === "day")?.value ?? "00";
  return `${y}.${m}.${d}`;
}

/** 2026-11-01 → 2026-12-05 → "2026 年 11 月至 12 月"。 */
export function formatMonthRange(startIso: string, endIso: string): string {
  const s = shanghaiParts(startIso);
  const e = shanghaiParts(endIso);
  const sy = s.find((p) => p.type === "year")?.value ?? "0000";
  const ey = e.find((p) => p.type === "year")?.value ?? "0000";
  const sm = Number(s.find((p) => p.type === "month")?.value ?? 0);
  const em = Number(e.find((p) => p.type === "month")?.value ?? 0);
  if (sy === ey) {
    return sm === em ? `${sy} 年 ${sm} 月` : `${sy} 年 ${sm} 月至 ${em} 月`;
  }
  return `${sy} 年 ${sm} 月至 ${ey} 年 ${em} 月`;
}

/** 生成 UUID v4。依赖浏览器 / Node 19+ 的 crypto.randomUUID。 */
export function newId(): string {
  return crypto.randomUUID();
}

/** 当前时间的 ISO 字符串（存储用，展示时再按 Asia/Shanghai 格式化）。 */
export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * 用 Web Crypto SHA-256 计算字符串的哈希，返回 64 位小写十六进制。
 * 统一用于证据版本 contentHash、媒体 sha256 与报告 contentHash。
 */
export async function computeSha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

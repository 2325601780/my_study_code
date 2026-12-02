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

/** 二进制版本：媒体文件等 ArrayBuffer/TypedArray 输入。 */
export async function computeSha256Bytes(input: Uint8Array | ArrayBuffer): Promise<string> {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  // crypto.subtle.digest 要求 ArrayBuffer（非 SharedArrayBuffer）——用 slice 复制保证类型
  const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

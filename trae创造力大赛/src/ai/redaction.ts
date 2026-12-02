/**
 * 客户端 PII 脱敏（纯函数，无副作用）。
 *
 * 触发场景：AI 调用前展示"将发送给 AI 的文本"预览，
 *          用户确认后才真正发起请求。脱敏只在预览/发送时应用，
 *          原始证据版本文本**不被修改**（AGENTS §9、§10）。
 *
 * 规则：
 * - 手机号 11 位：保留前 3 后 4，中间用 ****。
 * - 身份证 18 位：保留前 6 后 2，中间用 ***。
 * - 邮箱：保留用户名首字符和域名，中间用 ***。
 * - 银行卡 16–19 位：保留后 4 位，前全部 *。
 * - URL 中的 query 参数 token/key/secret/password 等：值替换为 [REDACTED]。
 */

const PHONE_RE = /(?<!\d)1[3-9]\d{9}(?!\d)/g;
const IDCARD_RE = /(?<!\d)(\d{6})\d{9}[\dXx](?!\d)/g;
const EMAIL_RE = /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{0,}@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const BANK_RE = /(?<!\d)\d{16,19}(?!\d)/g;
const SECRET_PARAM_RE = /([?&](?:token|key|secret|password|passwd|pwd|auth)=)([^&]*)/gi;

export function redact(text: string): string {
  if (!text) return text;
  let out = text;
  // URL 敏感参数 → 先处理，避免 token 值被其他规则误匹配
  out = out.replace(SECRET_PARAM_RE, "$1[REDACTED]");
  // 手机号
  out = out.replace(PHONE_RE, (m) => `${m.slice(0, 3)}****${m.slice(-4)}`);
  // 身份证
  out = out.replace(IDCARD_RE, (m, prefix: string) => `${prefix}***********${m.slice(-2)}`);
  // 邮箱
  out = out.replace(EMAIL_RE, (m, first) => `${first}***@${m.split("@")[1]}`);
  // 银行卡（排在身份证之后，避免身份证被误当作银行卡）
  out = out.replace(BANK_RE, (m) => "*".repeat(m.length - 4) + m.slice(-4));
  return out;
}

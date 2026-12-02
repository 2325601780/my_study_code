/** HTML 转义。所有用户生成文本（项目名、目标、陈述、引用）在 HTML 里显示前都必须过。 */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 清理外链：加 rel="noopener noreferrer" 防 window.opener 攻击。 */
export function safeAnchor(url: string, label: string): string {
  const safeUrl = escapeHtml(url);
  const safeLabel = escapeHtml(label);
  return `<a href="${safeUrl}" rel="noopener noreferrer" target="_blank">${safeLabel}</a>`;
}

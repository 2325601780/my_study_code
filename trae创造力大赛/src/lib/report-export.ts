/** 把当前页面内联的样式与报告纸张序列化为可离线打开的单文件 HTML。 */
export function downloadReportHtml(fileName: string, bodyHtml: string): void {
  const css = Array.from(document.querySelectorAll("style"))
    .map((element) => element.textContent ?? "")
    .join("\n");

  const html = [
    "<!doctype html>",
    '<html lang="zh-CN">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${fileName.replace(/\.html$/, "")}</title>`,
    `<style>${css}</style>`,
    "</head>",
    '<body style="background: var(--canvas)">',
    bodyHtml,
    "</body>",
    "</html>"
  ].join("");

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

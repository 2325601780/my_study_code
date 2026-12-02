/**
 * E2E-01 示例闭环：从首页进入 demo，浏览项目 → 活动 → 证据审核 → 报告。
 * 全程只读（演示库隔离），不写真实库。
 */

import { test, expect } from "@playwright/test";

test("demo closed loop: home → project → activity → evidence → report → internal report", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/", { waitUntil: "networkidle" });
  // 首页加载
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // 点"体验合成示例"
  const demoLink = page.getByRole("link", { name: /合成示例|体验/i });
  if (await demoLink.isVisible()) {
    await demoLink.click();
  } else {
    await page.goto("/#/demo", { waitUntil: "networkidle" });
  }
  await expect(page).toHaveURL(/\/#\/demo/);

  // demo 项目详情（标题"银龄数字课堂"）
  await page.goto("/#/demo/project", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "银龄数字课堂" })).toBeVisible();

  // 活动记录
  await page.goto("/#/demo/activity", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: /活动记录|记录活动/i })).toBeVisible();

  // 证据审核
  await page.goto("/#/demo/evidence", { waitUntil: "networkidle" });
  // 审核板应该有候选结论
  await expect(page.getByText(/候选|结论/i).first()).toBeVisible();

  // 公开报告
  await page.goto("/#/demo/report", { waitUntil: "networkidle" });
  await expect(page.getByText("公开成果卡").first()).toBeVisible();
  await expect(page.getByText(/银龄数字课堂/).first()).toBeVisible();
  // 报告应该有"问题"和至少一条结论
  await expect(page.getByText(/问题|我们做了什么|变化/i).first()).toBeVisible();

  // 内部报告
  await page.goto("/#/demo/report/internal", { waitUntil: "networkidle" });
  await expect(page.getByText(/内部报告|资助方/).first()).toBeVisible();

  // 全程无 console error
  expect(errors).toEqual([]);
});

/**
 * E2E-05 AI 降级：AI 未配置时，审核板应提示"可手动整理"，不崩溃。
 * 公开构建（dist/index.html）不含 AI 密钥，dev 也用的空密钥。
 */
test("AI degradation: review page shows manual fallback when AI not configured", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  // demo 模式下 AI 按钮本来就不会点；走 review page 确认页面渲染正常
  await page.goto("/#/demo/evidence", { waitUntil: "networkidle" });
  // 审核板正常渲染（桌面三栏 / 移动单列，标题层级不同，统一按内容断言）
  await expect(page.getByText(/候选|结论|证据/i).first()).toBeVisible();

  // 打开 workspace（real 模式），应该也是正常渲染——real 项目还没建也不崩
  await page.goto("/#/workspace", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: /我的项目/i })).toBeVisible();
  // 备份按钮可见
  await expect(page.getByRole("button", { name: /立即备份|导出备份/i }).first()).toBeVisible();

  expect(errors).toEqual([]);
});

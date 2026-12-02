/**
 * 回归：报告页"生成公开版 + 内部版报告"按钮必须真实生效。
 * 覆盖 bug：getLatestReport 用了不存在的 [projectId+audience] 索引导致 SchemaError。
 */

import { test, expect } from "@playwright/test";

test("report generation button works end-to-end", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push("PAGEERROR: " + err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push("CONSOLE: " + msg.text());
  });
  // 9.4 公开操作前的最后检查确认框
  page.on("dialog", (dialog) => dialog.accept());

  // 1. 建项目
  await page.goto("/#/workspace", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "创建项目", exact: true }).first().click();
  // 填表单（按 label 定位）
  await page.getByRole("textbox", { name: "项目名称" }).fill("E2E 报告回归项目");
  await page.getByRole("textbox", { name: "机构 / 团队名称" }).fill("E2E 团队");
  await page.getByRole("textbox", { name: "要解决的问题" }).fill("验证报告生成流程");
  await page.getByRole("textbox", { name: "目标" }).fill("跑通报告生成闭环");
  await page.getByRole("textbox", { name: "改变假设" }).fill("只要点按钮就能生成报告");
  await page.getByRole("textbox", { name: "服务对象" }).fill("内部测试");
  // 提交（表单内的"创建项目"按钮）
  await page.locator("form").getByRole("button", { name: "创建项目" }).click();
  // 创建后停留在列表页，点"打开项目"进入详情
  await page.getByRole("link", { name: "打开项目" }).first().click();
  await page.waitForURL(/workspace\/projects\//, { timeout: 5000 });

  // 2. 拿到 projectId，直接跳报告页
  const url = page.url();
  const match = url.match(/projects\/([^/]+)/);
  expect(match).toBeTruthy();
  const projectId = match![1];
  await page.goto(`/#/workspace/projects/${projectId}/report`, { waitUntil: "networkidle" });

  // 3. 点"生成公开版 + 内部版报告"
  const genBtn = page.getByRole("button", { name: /生成公开版/ });
  await expect(genBtn).toBeVisible();
  await genBtn.click();

  // 4. 等待生成完成：S07 工具栏 tab + 版本号 + 控制栏出现
  await expect(page.getByRole("button", { name: "公开成果卡" })).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole("button", { name: "资助方报告" })).toBeVisible({ timeout: 5000 });
  await expect(page.getByText(/版本 v\d+/).first()).toBeVisible();
  await expect(page.getByRole("complementary", { name: "准备这份报告" })).toBeVisible();
  await expect(page.getByRole("article", { name: "报告纸张" })).toBeVisible();

  // 4b. 切到资助方报告：S08 五段结构 + 内部声明
  await page.getByRole("button", { name: "资助方报告" }).click();
  await expect(page.getByText("项目证据报告")).toBeVisible();
  await expect(page.getByText("本报告含未公开内容")).toBeVisible();
  await expect(page.getByText("项目摘要")).toBeVisible();
  await expect(page.getByText("指标与口径")).toBeVisible();
  await expect(page.getByText("缺失证据和限制")).toBeVisible();

  // 5. 零 console error
  expect(errors).toEqual([]);
});

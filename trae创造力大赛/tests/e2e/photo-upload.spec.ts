/**
 * 照片上传 E2E：real 模式活动记录页的照片 section 必须可用（不再是占位文案）。
 * 验证：文件选择 → 处理反馈 → 篮子计数 → 缩略图预览。
 */

import { test, expect } from "@playwright/test";

// 最小合法 PNG（1x1 像素），前 8 字节是 PNG signature
const MINIMAL_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde,
  0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54,
  0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00, 0x00,
  0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d, 0xb0,
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44,
  0xae, 0x42, 0x60, 0x82
]);

test("real mode: photo upload section is functional (not placeholder)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  // 建项目 → 建活动
  await page.goto("/#/workspace", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "创建项目", exact: true }).first().click();
  await page.getByRole("textbox", { name: "项目名称" }).fill("照片上传测试");
  await page.getByRole("textbox", { name: "机构 / 团队名称" }).fill("测试团队");
  await page.getByRole("textbox", { name: "要解决的问题" }).fill("验证照片上传");
  await page.getByRole("textbox", { name: "目标" }).fill("照片能正常上传");
  await page.getByRole("textbox", { name: "改变假设" }).fill("上传照片即可");
  await page.getByRole("textbox", { name: "服务对象" }).fill("测试");
  await page.locator("form").getByRole("button", { name: "创建项目" }).click();
  await page.getByRole("link", { name: "打开项目" }).first().click();
  await page.waitForURL(/workspace\/projects\//, { timeout: 5000 });

  // 进入活动记录页
  const projectId = page.url().match(/projects\/([^/]+)/)![1];
  await page.goto(`/#/workspace/projects/${projectId}/activities/new`, { waitUntil: "networkidle" });

  // 照片 section 存在且不是占位文案
  await expect(page.getByRole("heading", { name: "照片" })).toBeVisible();
  await expect(page.getByText("照片上传将在下一阶段支持")).not.toBeVisible();

  // 选择照片
  const fileInput = page.locator("#photoInput");
  await fileInput.setInputFiles({
    name: "test-photo.png",
    mimeType: "image/png",
    buffer: MINIMAL_PNG
  });

  // 等待处理完成：缩略图或"已去元数据"标签出现
  await expect(page.getByText("已去元数据")).toBeVisible({ timeout: 10000 });
  // 文件名显示
  await expect(page.getByText("test-photo.png")).toBeVisible();
  // 篮子照片计数 = 1
  await expect(page.locator("aside").getByText("照片").locator("..").getByText("1")).toBeVisible();

  expect(errors).toEqual([]);
});

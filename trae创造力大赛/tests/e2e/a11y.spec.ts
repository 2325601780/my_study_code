/**
 * E2E 无障碍门禁：axe 扫描核心页面，禁止 serious / critical 违规。
 * 覆盖：首页、demo 项目、demo 证据审核、demo 公开报告、workspace。
 */

import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = [
  { name: "home", url: "/" },
  { name: "demo-project", url: "/#/demo/project" },
  { name: "demo-evidence", url: "/#/demo/evidence" },
  { name: "demo-report", url: "/#/demo/report" },
  { name: "workspace", url: "/#/workspace" }
];

for (const p of pages) {
  test(`axe: ${p.name} has no serious/critical violations`, async ({ page }) => {
    await page.goto(p.url, { waitUntil: "networkidle" });
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical"
    );
    expect(
      blocking.map((v) => ({
        id: v.id,
        impact: v.impact,
        description: v.description,
        nodes: v.nodes.slice(0, 3).map((n) => n.target)
      }))
    ).toEqual([]);
  });
}

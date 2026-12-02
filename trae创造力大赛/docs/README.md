# 益迹 ImpactTrace 项目文档

> 项目：TRAE AI 全国大学生创造力大赛 · 社会公益赛道  
> 项目形态：公益行动证据与成效报告工作台  
> 文档版本：1.0  
> 更新日期：2026-12-02

## 阅读顺序

1. [产品需求文档](./PRD.md)：产品目标、用户、功能范围、业务规则和验收标准。
2. [竞品分析](./COMPETITIVE_ANALYSIS.md)：商业产品、GitHub 开源项目和国内志愿平台对比。
3. [开发设计文档](./DEVELOPMENT_DESIGN.md)：技术架构、数据模型、接口、安全、UI 和里程碑。
4. [测试计划](./TEST_PLAN.md)：测试范围、用例、验收指标和真实用户测试。
5. [提交检查清单](./SUBMISSION_CHECKLIST.md)：赛事资格、材料、链接和提交日复核清单。
6. [UI 设计执行文档](./UI_DESIGN_SPEC.md)：OpenDesign 的逐屏设计规格、状态、文案和生成提示。
7. [UI 契约](./UI_CONTRACT.md)：OpenDesign 原型的固化约束与验收清单；原型见 [UI_PROTOTYPE.html](./UI_PROTOTYPE.html)。
8. [项目进度台账](./PROJECT_PROGRESS_LEDGER.md)：当前实现状态、P0 缺口、验证记录与下一次接手任务。
9. [端到端流程与 BPMN](./IMPACTRACE_PROCESS_AND_BPMN.md)：业务流程说明；机器可编辑文件见 [impacttrace-end-to-end.bpmn](./impacttrace-end-to-end.bpmn)，预览见 [impacttrace-end-to-end.png](./impacttrace-end-to-end.png) / [impacttrace-end-to-end.svg](./impacttrace-end-to-end.svg)。

机器可读的设计系统位于项目根目录：[DESIGN.md](../DESIGN.md)。

## 项目定位

益迹不是普通 AI 报告生成器，而是面向高校志愿团队和小型公益机构的证据工作台。产品将一次公益活动整理为：

**项目目标 → 活动记录 → 证据 → AI 候选结论 → 人工审核 → 指标计算 → 公开成果卡/内部证据报告。**

核心约束是：每条事实性结论必须有出处，每个数字都必须能由结构化记录复算，AI 不负责编写最终报告。

## 当前基线

- 参赛方式：个人参赛，不使用团队协作开发。
- 开发工具：全部作品代码在 TRAE 内从 0 到 1 完成并保留 Session ID。
- 技术栈：Vite、React、TypeScript、Dexie、Zod、Vitest、Playwright；`vite-plugin-singlefile` 产出单文件 HTML。
- 设计交付：OpenDesign 读取根目录 `DESIGN.md`，按 `docs/UI_DESIGN_SPEC.md` 生成响应式原型。
- 部署：把 `dist/index.html` 上传到任意静态 HTTPS 托管；同一文件可双击离线使用。
- 官方作品提交截止：2026-12-25，北京时间；项目计划提前至 2026-12-23 提交。
- 当前阶段：本地数据主干、核心页面与演示闭环框架已落盘；AI 提取、真实报告快照、媒体/ZIP、备份恢复与 E2E 仍需补齐。以 [项目进度台账](./PROJECT_PROGRESS_LEDGER.md) 为准。

## 状态说明

- `PRD.md` 中的 P0 需求为开发必做项。
- P1 只有不影响 P0、测试和提交时才可实施。
- 官方信息以赛事页面和主办方后续通知为准。

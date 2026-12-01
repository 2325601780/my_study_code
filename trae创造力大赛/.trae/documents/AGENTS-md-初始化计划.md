# AGENTS.md 初始化计划

## 1. 目标

在项目根目录创建 `AGENTS.md`，作为所有 AI Agent 进入本仓库时的统一行为规范：说明项目是什么、改代码前读什么、必须遵守的架构/数据/AI/隐私规则、交付前跑什么命令。采用「精简规范版」，约 120–180 行，只写约束与索引，不复制文档正文。

## 2. 当前状态分析

- 仓库当前只有文档，没有代码：`readme.md`、`DESIGN.md`、`docs/` 下 7 份文档。
- 尚无 `AGENTS.md`、`package.json`、`src/`、`tests/`，因此 AGENTS.md 需为「开发基线约束」，而非现状描述。
- 事实来源：
  - [docs/README.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/README.md)：阅读顺序、参赛方式、技术栈、当前阶段。
  - [docs/PRD.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/PRD.md)：P0/P1/P2 范围、业务规则、隐私安全、完成定义。
  - [docs/DEVELOPMENT_DESIGN.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/DEVELOPMENT_DESIGN.md)：依赖版本、命令、目录结构、架构规则、数据模型、AI 契约、安全、备份、测试要求。
  - [DESIGN.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/DESIGN.md)：设计令牌与视觉红线。
  - [docs/TEST_PLAN.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/TEST_PLAN.md)：测试范围、E2E 场景、退出标准。
- 用户澄清：`readme.md` 是个人笔记，与项目无关；AGENTS.md 不写 Claude Code / Codex / 模型选型等工具分工，以 docs 中的参赛约束为准（全部代码在 TRAE 内完成并保留 Session ID）。

## 3. 拟创建文件

仅新增一个文件：根目录 `AGENTS.md`（中文）。不修改任何现有文档，不新增其他文件。

### 3.1 章节结构（约 120–180 行）

1. **项目定位**：益迹 ImpactTrace；一句话价值；核心闭环 6 步；核心主张「每条结论都有出处，每个数字都能复算」。
2. **改代码前必读**：按任务类型给出阅读顺序——产品行为读 PRD，实现读 DEVELOPMENT_DESIGN，UI 读 DESIGN.md + docs/UI_DESIGN_SPEC.md，测试读 TEST_PLAN。要求先读后改，不臆造未写入文档的行为。
3. **技术栈与命令**：Node 24 / npm 11；Next.js 16.4.6、React 19.3.1、TypeScript 7.0.2、Dexie 4.4.7、Zod 4.6.7、Vitest 5.1.2、Playwright 1.65.1；列出 `dev / lint / typecheck / test / test:e2e / build / start`，并声明交付前必须全部通过（build 不列为 run 前的必须项，按文档原样列出）。
4. **架构硬性规则**：`domain/` 纯 TS 不导入 React/Dexie/Next/fetch；UI 只能经 Repository 写库；Repository 负责事务、引用完整性、审计；AI 路由无状态、不持久化正文；报告由纯函数基于快照生成、不调模型；演示库 `impacttrace-demo-v1` 与真实库 `impacttrace-local-v1` 隔离；数据库访问必须在客户端组件挂载后。
5. **目录约定**：给出精简版 `src/app`、`src/components`、`src/domain`、`src/data`、`src/ai`、`src/lib`、`src/hooks`、`tests/`，指向 DEVELOPMENT_DESIGN 第 4 节作为完整版。
6. **数据与领域约束**：UUID + ISO 8601 UTC + Asia/Shanghai 展示；写入前 Zod parse；不可变实体与版本化（EvidenceVersion / Measurement 修订、`superseded`、`stale` 传播）；指标只算 `complete` 且未删除活动；`cumulative / latest / ratio` 口径；零分母显示「无法计算」不显示 NaN/Infinity；历史报告快照不受后续修改影响。
7. **AI 边界**：只产出候选结论；必须携带 evidenceId + 可精确匹配的原文引用；结论数字必须存在于引用或 Measurement；无出处即整条丢弃；Prompt Injection 视为数据；最多 6 条、单条 240 字；失败统一降级为「保留输入 + 手动模式」；错误码表精简列出。
8. **隐私与安全红线**：密钥仅在服务端环境变量，禁止进仓库/客户端/截图/视频；发送 AI 前客户端与服务端双重脱敏并展示预览；所有用户文本 `escapeHtml()`，禁止 `dangerouslySetInnerHTML`；导出 HTML 无 script/iframe/object/事件属性；公开报告过滤顺序（approved → 非 high → public_report 同意 → photo_publication 同意 → 引用有效 → 数字校验）；媒体校验 MIME + 文件头、单张 10MB、公开导出前移除 EXIF/GPS；备份恢复原子化，失败不覆盖现有数据；清空需输入「清空」二次确认。
9. **设计系统规则**：先读 `DESIGN.md`；只能用其中令牌，不新增颜色/字体；source thread 是唯一记忆点；禁渐变、玻璃拟态、紫色 AI 图标、霓虹绿；状态必须颜色+图标+文字；只用合成示例数据。
10. **无障碍与响应式**：360–1440px；触控 ≥44px；显式 label + `aria-describedby`；`aria-live`；弹窗焦点捕获与返回；`prefers-reduced-motion`；移动端 1024px 以下证据面板转底部抽屉。
11. **编码与依赖约定**：TypeScript 严格模式；数据结构先定义 Zod schema 再由 schema 推导类型；不引入 UI 组件库、状态管理框架、图表库、LangChain；依赖使用精确版本并提交 `package-lock.json`；新增依赖前说明理由。
12. **交付前检查**：必须运行 `npm run lint && npm run typecheck && npm run test && npm run test:e2e && npm run build`；P0 验收引用 PRD F-01–F-15；文档与代码行为不一致时，先改文档还是改代码必须显式说明并同步另一侧。
13. **禁止事项**：不做 P1/P2 功能（除非 P0 全绿且不影响 12-23 提交）；不伪造用户数据/证言/截图/指标；不改写已发布迁移；不把 AI 文本当作事实来源；不在报告生成时调用模型。

### 3.2 写法要求

- 使用祈使句与可检查的规则，避免空泛倡导。
- 每条规则附来源文档的相对链接，便于追溯。
- 不重复文档中的长表格与代码块，仅保留命令、红线、过滤顺序等高频信息。
- 不写入个人笔记内容（工具/模型分工）、时间估计和营销式表述。

## 4. 假设与决策

| 项 | 决策 | 理由 |
|---|---|---|
| 文件位置 | 仓库根目录 `AGENTS.md` | 主流 Agent 约定，工具默认从根目录加载 |
| 语言 | 中文 | 项目文档与用户语言均为中文 |
| 深度 | 精简规范版 | 用户已选择；避免与 docs 重复导致双份真相 |
| 工具分工 | 不写入 | 用户说明 readme.md 为个人笔记；参赛要求全部在 TRAE 内完成 |
| 是否新建其他文件 | 否 | 仅初始化 AGENTS.md |
| 是否修改 readme.md | 否 | 与本次任务无关 |

## 5. 验证步骤

1. 确认 `AGENTS.md` 位于仓库根目录且被 `docs/README.md` 的文档体系覆盖（可选：不修改链接，仅确认不会造成引用歧义）。
2. 逐条核对：命令与 DEVELOPMENT_DESIGN 2.3 一致；依赖版本与 2.2 一致；架构规则与 3.2 一致；公开报告过滤顺序与 6.4 一致；数据库名与 5.3 一致。
3. 检查所有相对链接可解析（`docs/PRD.md`、`docs/DEVELOPMENT_DESIGN.md`、`docs/TEST_PLAN.md`、`docs/UI_DESIGN_SPEC.md`、`DESIGN.md`）。
4. 检查无个人笔记残留、无未定义术语、无与 docs 冲突的表述。
5. 通读确认篇幅在 120–180 行左右，且执行者仅凭 AGENTS.md + 链接文档即可开始第一个开发任务。

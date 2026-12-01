# AGENTS.md 升级为完整手册版计划

## 1. 目标

将现有根目录 [AGENTS.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/AGENTS.md)（当前 164 行精简版）升级为「完整手册版」：约 330–420 行，在不复制大段文档正文的前提下，补齐目录结构、核心数据模型与状态机、AI 接口契约、备份恢复、页面清单、性能与可观测性、开发阶段与 Session 规划、提交复核。目标是 Agent 只读本文件即可知道「做什么、在哪做、不能做什么、做完怎么验」。

## 2. 当前状态分析

- 根目录已有 `AGENTS.md`，共 13 节：项目定位、必读文档、技术栈与命令、架构硬性规则、目录约定（精简）、数据与领域约束（要点式）、AI 边界、隐私安全红线、设计系统规则、无障碍、编码约定、交付前检查、禁止事项。
- 该版本偏「红线清单」，缺少可直接执行的结构化信息：完整目录树、实体与 Dexie 索引、状态机、AI 请求/响应契约、备份 ZIP 格式与恢复流程、页面路由清单、测试用例覆盖、里程碑与 Session 分工。
- 现有事实来源均已确认：
  - [docs/PRD.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/PRD.md)：定位、非目标、F-01–F-15、业务规则、路由、隐私、里程碑。
  - [docs/DEVELOPMENT_DESIGN.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/DEVELOPMENT_DESIGN.md)：依赖、命令、架构与数据流、完整目录、类型定义、Dexie 表、领域服务、页面组件、AI 契约、安全、备份、性能、阶段 A–F、Session S1–S5。
  - [DESIGN.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/DESIGN.md)：令牌、组件样式、布局、动效、文案红线。
  - [docs/UI_DESIGN_SPEC.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/UI_DESIGN_SPEC.md)：source thread、确认印章、屏幕 S01–S09、画布与间距。
  - [docs/TEST_PLAN.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/TEST_PLAN.md)：测试层级、E2E-01–08、缺陷等级、退出标准。
  - [docs/SUBMISSION_CHECKLIST.md](file:///e:/datafile/webAI_study/2026learn/trae%E5%88%9B%E9%80%A0%E5%8A%9B%E5%A4%A7%E8%B5%9B/docs/SUBMISSION_CHECKLIST.md)：原创性、Session、材料、提交日技术复核、备用方案。
- 约束沿用上一轮澄清：`readme.md` 是个人笔记，与项目无关；不写 Claude Code / Codex / 模型选型等工具分工。

## 3. 拟修改文件

仅重写根目录 `AGENTS.md` 一个文件；不修改 `docs/` 下任何文档，不新增其他文件。

### 3.1 新的章节结构（20 节，约 330–420 行）

| # | 章节 | 内容要点 | 主要来源 |
|---|---|---|---|
| 0 | 使用说明 | 本文件优先级、与 docs 的关系、冲突处理 | docs/README.md |
| 1 | 项目定位与边界 | 一句话定位、核心主张、6 步闭环、用户、非目标（不做招募/捐赠/CRM/因果推断/云同步） | PRD 3、4、5.3 |
| 2 | 参赛约束与交付基线 | 个人参赛、赛事期间从 0 到 1、全程 TRAE、需保留 Session ID；计划 2026-12-23 提交、官方截止 12-25；个人作品不含外部贡献者 | PRD 2、SUBMISSION 2–3 |
| 3 | 改代码前必读 | 任务 → 文档 → 关键章节的映射表；先读后改原则 | docs/README 阅读顺序 |
| 4 | 技术栈与命令 | 运行环境、完整精确依赖表（13 项含用途）、7 条命令、交付前必须 5 条全绿 | DEVELOPMENT 2.1–2.3 |
| 5 | 完整目录结构 | 完整 `src/` 与 `tests/` 树（组件、Repository、迁移、演示种子、AI 模块、lib、hooks）；新增目录前先查表 | DEVELOPMENT 4 |
| 6 | 架构规则与数据流 | domain 纯函数、Repository 事务、AI 无状态、报告纯函数、双 Dexie 实例、客户端挂载；活动记录 / AI 提取 / 审核报告三条数据流各 4–5 步 | DEVELOPMENT 3 |
| 7 | 数据模型与状态机 | 10 个实体一句话职责；Dexie 11 张表与索引用精简单行表示；4 条状态机（项目、活动、测量、结论、报告、同意）；引用完整性检查项；迁移规则 | DEVELOPMENT 5、PRD 6.6 |
| 8 | 领域服务规则 | 指标计算（三种聚合、零分母、目标为 0、缺测量）、测量版本、证据版本 7 步、同意有效性判定、公开/内部报告过滤顺序、快照哈希、审计动作清单 | DEVELOPMENT 6 |
| 9 | AI 接口契约 | 环境变量清单、请求/响应字段摘要（不给完整 TS）、输入限制（1–10 条证据 / 6000 字符 / 5 指标）、10 步调用流程、提示词 7 条约束、6 个错误码、限流说明 | DEVELOPMENT 8、PRD 9.3 |
| 10 | 隐私与安全 | 脱敏 5 类、发送预览、HTML 转义与禁用 API、导出无脚本、CSP/HSTS 等 5 项响应头、媒体 3 种 MIME + 10MB + 文件头 + EXIF、公开过滤顺序 | DEVELOPMENT 9、AGENTS 现有第 8 节 |
| 11 | 备份与恢复 | ZIP 结构（manifest/data.json/media）、manifest 字段、8 步原子恢复、清空与未备份提示 | DEVELOPMENT 10 |
| 12 | 页面与组件清单 | 7 条路由表；首页、示例页、项目页、活动录入、证据审核板、报告页各 3–5 条要点；组件按 layout/project/activity/evidence/report/ui 分组 | PRD 8.1、DEVELOPMENT 7 |
| 13 | 设计系统规则 | 只读 DESIGN.md 令牌；source thread（2px/10px 节点、实线/虚线/氧化红）；确认印章（双重边框、-1.5°、180ms）；9 个屏幕 S01–S09；容器 1240px / 报告 720px；禁渐变、紫色、霓虹绿；文案红线 | DESIGN.md、UI_DESIGN_SPEC 4–7 |
| 14 | 无障碍与响应式 | 360–1440、断点、44px、显式 label + aria-describedby、aria-live、弹窗焦点、reduced-motion、1024 底部抽屉、768 堆叠、打印 A4 | PRD 8.3、TEST_PLAN 10 |
| 15 | 性能与可观测性 | 首屏 3s、本地 1s、报告 2s、AI 30s 超时、100 活动/50 指标/20MB、`/api/health`、日志不落正文与密钥 | PRD 11、DEVELOPMENT 11–12 |
| 16 | 编码与依赖约定 | 严格模式、Zod schema 优先、无 UI 库/状态库/图表库/LangChain、精确版本、迁移不可原地改、提交前清理调试代码 | DEVELOPMENT 2.2、AGENTS 现有第 11 节 |
| 17 | 测试与验收 | 测试层级（unit/integration/e2e）；必须覆盖的 7 类场景；缺陷 P0–P3 定义与发布要求；退出标准（含 axe、E2E-01/05、可追溯率 100%） | TEST_PLAN 5–15 |
| 18 | 开发阶段与 Session 规划 | 阶段 A–F 日期与产出；S1–S5 Session 主题与产物；每个 Session 需记录的内容 | DEVELOPMENT 13–14 |
| 19 | 交付前检查与禁止事项 | 5 条命令；提交日技术复核 8 项；紧急备用方案 5 条；禁止事项（P1/P2、伪造数据、密钥、旧代码、绕过验收） | SUBMISSION 11、15；PRD 13.2 |

### 3.2 写法与取舍

- 每条规则后附相对链接与章节号，便于追溯；重复内容只在「红线」出现一次，其余章节引用。
- 实体与接口用表格或单行摘要，不粘贴完整 TypeScript 定义；完整定义留在 DEVELOPMENT_DESIGN。
- 所有路径、表名、错误码、数据库名、环境变量名必须与来源文档逐字一致。
- 篇幅控制在 330–420 行；超过 420 行时优先压缩解释性文字，不删可执行规则。
- 保持中文与祈使句；不写营销语、不写个人工具/模型分工、不给时间估计。

## 4. 假设与决策

| 项 | 决策 |
|---|---|
| 文件名与位置 | 保持根目录 `AGENTS.md`（Windows 下与 `Agents.md` 同一文件），不重命名、不删除 |
| 语言 | 中文 |
| 完整版定义 | 按上一轮「完整手册版」描述：补齐目录、数据模型、AI 契约、备份、页面、测试、里程碑与 Session |
| 是否复制文档全文 | 否，只做可执行摘要 + 链接；避免双份真相 |
| 是否修改 docs | 否 |
| 是否引入工具分工 | 否 |
| 是否新增其他文件 | 否，仅改 `AGENTS.md` |

## 5. 验证步骤

1. `AGENTS.md` 行数在 330–420 之间，20 个章节齐全且编号连续。
2. 逐项比对：依赖版本与 DEVELOPMENT 2.2 一致；命令与 2.3 一致；目录树与第 4 节一致；Dexie 表与索引与 5.3 一致；错误码与 8.6 一致；备份结构与 10.1 一致；路由与 PRD 8.1 一致；缺陷等级与 TEST_PLAN 14 一致。
3. 用脚本抽取所有 Markdown 相对链接，确认全部可解析（`docs/*.md`、`DESIGN.md`）。
4. 全文检索确认没有出现 Claude Code / Codex / 模型选型等个人笔记内容，没有 `lorem`、`TODO`、占位符。
5. 通读检查：不熟悉本仓库的 Agent 仅凭 `AGENTS.md` + 被引用文档，能确定第一个开发任务的文件路径、命令和验收命令。

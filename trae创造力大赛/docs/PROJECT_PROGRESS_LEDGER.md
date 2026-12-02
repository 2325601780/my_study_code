# 益迹 ImpactTrace 项目进度台账

> 台账版本：2026-12-02-01  
> 项目计划提交：2026-12-23（北京时间）  
> 功能冻结：2026-12-13  
> 官方截止：2026-12-25（北京时间）  
> 当前结论：**已有可运行的本地数据主干、演示闭环框架和高质量 UI；真实 AI、真实报告快照、媒体/ZIP、备份恢复与 E2E 尚未闭环。**

## 1. 接手入口

下一次开发从这里开始，不要先大面积重构：

1. 先读 `AGENTS.md`。
2. 再读 `docs/README.md`、`docs/PRD.md` 的 3/6/7/8/10/12/14、`docs/DEVELOPMENT_DESIGN.md` 的 3–6/8–16、`docs/TEST_PLAN.md` 的 5–8/14–15。
3. 读本台账和 `docs/IMPACTRACE_PROCESS_AND_BPMN.md`。
4. 查当前质量门禁：`npm run lint`、`npm run typecheck`、`npm run test`、`npm run build`。
5. 从第 8 节的 **DEV-01 或 DEV-02** 继续，不要从未实现的 P1/P2 开始。

当前关键入口文件：

| 模块 | 文件 |
|---|---|
| 路由 | `src/App.tsx`、`src/lib/routes.ts` |
| 数据库 | `src/data/db.ts`、`src/data/migrations/v1.ts` |
| 领域 schema | `src/domain/schemas.ts`、`src/domain/types.ts` |
| 指标 | `src/domain/metrics.ts`、`src/components/project/measurement-form.tsx` |
| 活动录入 | `src/components/activity/activity-capture-page.tsx`、`activity-form-mapper.ts` |
| 证据审核 | `src/components/evidence/evidence-review-page.tsx`、`src/data/project-view-model.ts` |
| 演示报告 | `src/components/report/public-report-page.tsx`、`internal-report-page.tsx` |
| 数据访问 | `src/data/repositories/*` |
| 测试 | `tests/unit/*`、`tests/integration/*`、`tests/e2e/` |

## 2. 事实快照

- 最近基线核验：2026-12-02（Asia/Shanghai）。
- 源码：约 61 个 TS/TSX/CSS 文件，约 9,276 行。
- 测试：7 个测试文件，45 个 Vitest 用例。
- 现有截图：`screens/workspace-empty.png`、`screens/demo.png`、`screens/evidence.png`、`screens/report-public.png`、`screens/report-internal.png`。
- 产品页面已具备较强的视觉完成度：首页、示例项目、项目详情、活动录入、证据审核、公开成果卡、资助方报告均有桌面截图。
- 真实项目主链已能创建项目、添加指标、记录文字证据并完成活动；已通过本机 Chrome 手工冒烟测试。
- 演示闭环手工冒烟：首页 → 示例项目 → 证据审核 → 公开成果卡，页面无 console/page error。
- `npm run build` 生成单文件 `dist/index.html`，未发现外部 `<script src>` 或样式外链，未发现 `.env.local` 中的本地 key。
- **但当前 P0 验收通过数为 0/15；11 项为部分实现，4 项未开始。** 该计数按 PRD F-01–F-15 的完整验收标准，不按“页面上有一个入口”计数。

## 3. 质量门禁基线

| 命令 | 2026-12-02 结果 | 说明 |
|---|---|---|
| `npm run lint` | 通过 | ESLint 无输出错误 |
| `npm run typecheck` | 通过 | `tsc --noEmit` 通过 |
| `npm run test` | 通过 | 6 个测试文件、45 个用例全部通过（Vitest 汇总） |
| `npm run build` | 通过 | Vite 单文件产物 `dist/index.html`，约 566.33 kB |
| `npm run test:e2e` | 未通过 | 现有 Vite 监听 `localhost:5173`，Playwright 使用 `127.0.0.1:5173` 并尝试启动第二个 Vite，触发 command lock；同时 `tests/e2e/` 只有 `.gitkeep` |
| Playwright 浏览器 | 未安装 | 手工使用系统 Chrome 冒烟通过，但 Playwright Chromium 可执行文件缺失 |

结论：`lint`、`typecheck`、`unit/integration`、`build` 可作为当前回归基线；**不能把 E2E 计为通过**。接手后应先修 DEV-01，再继续业务闭环。

## 4. Git 与工作区状态

当前工作区位于父仓库 `E:\datafile\webAI_study\2026learn` 下：

- 父仓库当前分支：`main`。
- `trae创造力大赛/` 整个目录在父仓库中仍是未跟踪状态。
- 父仓库还有与本项目无关的修改/未跟踪文件（例如 `js/`、`test.js` 等），不得随手一起提交。
- 本项目内的 `.gitignore` 已忽略 `node_modules/`、`dist/`、`dist-local/`、`.env.local`、`playwright-report/`、`test-results/`。
- `.env.local` 和 `dist-local/` 只能本机使用，不得提交、截图或公开分享。
- 下一次提交前应明确采用哪种 Git 边界：把本项目作为独立仓库，或由维护者确认从父仓库跟踪本项目；在确认前不要批量 `git add .`。

## 5. 当前功能状态（P0 验收矩阵）

| ID | 功能 | 当前状态 | 已存在证据 | 主要缺口 / 下一步 |
|---|---|---|---|---|
| F-01 | 公开演示与引导 | 部分 | 首页、`#/demo`、示例项目、审核页、报告页；Chrome 冒烟无错误 | 审核页的确认/拒绝目前是演示内存状态，不会进入报告页；报告不是从本次审核结果生成的快照；需把 demo 审核状态也接到确定性报告视图或持久化演示状态 |
| F-02 | 项目管理 | 部分 | `createProject`、`listProjects`、指标 CRUD、项目创建 UI | 缺项目编辑、归档；项目表单字段校验和日期范围规则需补；无项目设置页 |
| F-03 | 活动记录 | 部分 | 真实模式创建草稿、自动保存、文字证据、完成活动；移动布局样式 | 缺照片、外链、真实录入页内结构化测量、多个证据项/证据标签；当前真实页提示“下一阶段支持” |
| F-04 | AI 候选提取 | 未开始 | `src/ai/config.ts` 仅读构建期配置 | 缺 `client.ts`、`prompt.ts`、`redaction.ts`、`validation.ts`、发送预览、错误降级与 UI |
| F-05 | 证据审核 | 部分 | 真实模式可 `approveClaim` / `rejectClaim`；来源侧栏、状态标签、高风险提示 | 缺人工新增/编辑候选结论的 UI；编辑后回 `pending` 的 Repository/UI；补证流程；演示状态未真正驱动报告 |
| F-06 | 测量与指标 | 部分 | 三聚合算法、零分母/目标 0/软删除单元测试；测量 Repository 版本化；测量表单可选择活动与证据 | 项目详情未展示目标、完成率、分子/分母、样本量等完整验收信息；活动录入页没有测量；测量 UI 未纳入自动 E2E |
| F-07 | 双版本报告 | 部分 | 公开/资助方演示页；`project-view-model.ts` 有过滤规则；报告页视觉已可用 | 缺真实报告路由、受众选择、真实生成、证据附录完整性和版本管理；报告页仅使用演示数据 |
| F-08 | 报告导出 | 部分 | 演示页可下载 HTML/打印；单文件导出函数 | 缺真实报告快照导出、PII 复审、导出 HTML 的 CSP/安全头、附件下载语义、打印分页测试 |
| F-09 | 备份恢复 | 未开始 | `fflate` 依赖存在；UI 有备份/导入按钮但显示“后续阶段支持” | 缺 `lib/zip.ts`、`backup-repository.ts`、manifest/data/media、临时表原子恢复、损坏/哈希/引用校验 |
| F-10 | 异常降级 | 未开始 | 活动保存有保存态/错误态；AI 配置缺失无请求 | AI 未配置、超时、429、5xx、断网、存储不足的手动路径都未完整接通；当前手动新增结论 UI 仍是占位 |
| F-11 | 本地数据安全 | 部分 | 演示库/真实库分离；schemaVersion=1；备份提示文案；`clear` 未实现 | 缺清空工作区、二次确认、未备份提示、备份主入口的真实动作、跨库隔离 E2E |
| F-12 | 证据版本与审计 | 部分 | `createEvidenceVersion`、SHA-256、stale 传播、审计 Repository；集成测试 | 缺证据编辑 UI、证据版本历史展示、历史报告快照传播验证、报告级审计 |
| F-13 | 同意与隐私 | 部分 | 四种 scope schema；`grantConsent` / `revokeConsent`；有效同意纯函数；view model 授权过滤 | 缺撤回授权 UI、照片公开授权、项目级同意展示、媒体公开过滤；`revokeConsent` 目前写入的 `subjectType` 固定为 `organization`，需修正 |
| F-14 | 报告快照 | 未开始 | `reportSnapshotSchema` 和 Dexie 表已定义 | 缺 `report-repository.ts`、版本递增、快照内容哈希、HTML 生成、不可变读取、历史报告不变测试 |
| F-15 | 无障碍响应式 | 部分 | 360–1440 视觉样式、焦点/状态文案、移动布局截图；无 axe 问题证据 | 缺 Playwright/axe 自动化、键盘全流程、弹窗焦点捕获、减少动效与打印版检查 |

### 5.1 进度口径

- 已实现（可作为稳定基线）：项目创建、指标 CRUD、活动文字证据、自动保存、活动完成门槛、证据版本/stale、测量版本、指标计算、同意有效性和基础演示 UI。
- 部分实现（需要在本轮补齐）：真实审核编辑、真实报告、导出安全、项目编辑/归档、照片媒体、数据清空、无障碍验证。
- 未开始（阻断闭环）：AI 处理、真实报告快照/版本、ZIP 备份/恢复、E2E 主链。
- 不计入完成：仅有 schema、仅有一个演示页、仅有一个占位按钮、仅通过单元测试但 UI/验收未覆盖。

## 6. 阶段进度（按 DEVELOPMENT_DESIGN 13）

| 阶段 | 计划内容 | 当前判断 | 主要证据 / 缺口 |
|---|---|---|---|
| A 基础工程 | Vite + React、TS/ESLint/Vitest/Playwright、设计令牌、骨架、schema | 基本完成 | 工程可启动、可构建、lint/typecheck/test 通过；Playwright 运行环境和 E2E 尚未完成 |
| B 本地数据 | Dexie v1、Repository、迁移、项目/指标、活动/证据、演示库 | 进行中 | 数据库、迁移、项目/指标/活动/证据/测量/同意/结论主表已存在；项目编辑归档、照片媒体、备份缺失 |
| C AI 与审核 | provider、提示词、脱敏、校验、审核状态机、失败降级 | 进行中/明显滞后 | 审核确认拒绝已有；AI 全链缺失；人工新增 UI 和编辑回退缺失 |
| D 指标与报告 | Measurement、指标、双版本报告、快照、审计 | 指标部分完成，报告未闭环 | 指标纯函数与测量 Repository可测；真实报告 Repository/路由/快照/版本缺失 |
| E 导出与安全 | 单文件 HTML、打印、图片、ZIP、PII/CSP、无障碍 | 演示部分完成 | 演示 HTML/打印存在；真实导出、媒体、ZIP、PII、axe 缺失 |
| F 验证与提交 | 部署、用户测试、缺陷、视频截图 Session | 未开始 | 尚无 E2E、无真实用户测试材料、无 Session ID 归档 |

## 7. BPMN 与台账的对应关系

详见 `docs/IMPACTRACE_PROCESS_AND_BPMN.md`。最需要优先关注的 BPMN 节点：

1. `Task_SnapshotReport`：F-14/F-07/F-08 的共同阻断点。
2. `Task_ManualClaim` + `Task_ReviewClaims`：F-04/F-05/F-10 的人工兜底路径。
3. `Gateway_AIMode` + `Task_RedactPreview` + `Task_AIExtract` + `Task_ValidateAI`：F-04/F-10 的 AI 全链。
4. `Task_CreateEvidenceVersion` + `Task_GrantConsent`：F-12/F-13 的证据安全和授权撤回。
5. 数据保护池：F-09/F-11 的原子恢复与数据安全。

## 8. 下次直接接手的任务队列

### DEV-01 修复 E2E 运行基线（先做，0.5 个会话）

**问题**：`playwright.config.ts` 的 `baseURL` 是 `127.0.0.1:5173`，而当前 Vite 监听 `localhost:5173`；Playwright 启动第二个 Vite 被 command lock 拒绝。且 `tests/e2e/` 没有测试。

**改哪里**：
- `playwright.config.ts`：统一 `baseURL` 与 Vite 地址；推荐 `baseURL: "http://localhost:5173"`，或把 `webServer.command` 改为 `npm run dev -- --host 127.0.0.1`。
- `tests/e2e/`：新增 `demo-flow.spec.ts`；先验证首页 → 示例 → 审核 → 报告。
- 首次运行 `npx playwright install chromium`。

**验收**：
- `npm run test:e2e` 在全新 shell 中通过。
- 桌面/移动两个项目至少各有 1 条冒烟测试。
- 测试失败时保留 trace，不修改业务数据。

### DEV-02 真实报告领域服务与 Repository（P0 最高优先）

**目标**：把 `project-view-model.ts` 中的过滤规则收口为纯领域服务，并生成真实报告快照。

**改哪里**：
- 新建 `src/domain/report.ts`：受众过滤、证据/测量/同意校验、快照内容哈希规范化。禁止导入 React/Dexie/fetch。
- 新建 `src/domain/evidence.ts` 或等价纯函数：引用有效性、数字校验、stale 判断。
- 新建 `src/data/repositories/report-repository.ts`：`generateReportSnapshot`、`listReports`、`getReport`、`nextVersion`，在同一 Dexie 事务中写入 `ReportSnapshot` 与 `AuditEvent`。
- 修改 `src/domain/schemas.ts`：若快照哈希需要明确规范化字段，先更新 schema 与 DEVELOPMENT_DESIGN。
- 新增 `tests/unit/report.test.ts`、`tests/integration/report-repository.test.ts`。

**验收**：
- 公开版只含 `approved`、非 high、`public_report` 有效且引用有效内容。
- 内部版满足 `internal_report`，高风险仍排除。
- `contentHash` 对相同逻辑快照稳定、对内容变化变化。
- 生成后修改源数据不影响旧快照；“更新报告”生成新 version，不覆盖旧版本。
- 失败事务回滚且写入字段级领域错误。

### DEV-03 接入真实报告页面、版本与安全导出（与 DEV-02 同批）

**改哪里**：
- `src/lib/routes.ts`、`src/App.tsx`：增加 `#/workspace/reports/:reportId` 及项目报告生成入口。
- `src/components/report/`：抽出真实报告组件，不再依赖 `demoReportCopy`；保留公开/资助方两套视图。
- `src/lib/report-export.ts`：增加 `escapeHtml`、无脚本/无事件属性清洗、下载附件文件名净化、PII 导出前检查。
- 若新增 `src/lib/html.ts`，必须保持领域层不依赖浏览器。

**验收**：
- E2E-02：创建项目 → 活动 → 测量 → 手动/可用 AI 结论 → 报告 → 刷新后报告仍在。
- 导出的 HTML 可直接双击打开，无外部脚本、无 `<script>`/`iframe`/事件属性，证据引用可读。
- 打印 PDF 分页、标题层级、证据附录可读。

### DEV-04 人工候选结论与审核编辑闭环

**改哪里**：
- `src/data/repositories/claim-repository.ts`：新增 `createAIClaim`（若需要）、`updateClaimAsPending`、必要的引用/数字/测量校验函数；`revokeConsent` 保留原 `subjectType`，不要固定为 `organization`。
- 新建 `src/components/evidence/claim-editor.tsx` 或等价组件：选择 kind、statement、citations、measurementIds、强度/风险。
- `src/components/evidence/evidence-review-page.tsx`：把“手动添加候选结论”占位按钮接上；增加编辑后回 `pending`。
- 新增/扩展集成测试：无引用不能确认、编辑回 pending、旧证据版本使已确认结论 stale。

**验收**：
- AI 不可用时用户仍可手动完成一条带精确引用的候选结论。
- 确认/拒绝/编辑/补证均有审计。
- 审核 UI 键盘可操作，错误和状态有 `aria-live`。

### DEV-05 AI 客户端与降级链

**改哪里**：
- `src/ai/redaction.ts`：手机号、身份证、邮箱、银行卡、URL 敏感参数遮蔽。
- `src/ai/prompt.ts`：证据是数据不是指令；禁止外部事实、因果、受益人原话、无出处数字。
- `src/ai/validation.ts`：Zod、证据 ID/原文引用/数字/measurementIds、≤6 条、长度限制。
- `src/ai/client.ts`：请求 Zod、发送预览确认、30s 超时、5xx/网络单次重试、错误码映射、只记录状态/耗时/token。
- `src/ai/config.ts`：补齐 `AI_MAX_INPUT_CHARS`、`AI_MAX_CLAIMS`，检查 CSP 的 `connect-src` 是否应跟 `LLM_BASE_URL` 一致。
- 新增 UI：发送预览、失败后保留输入并进入手动模式。

**验收**：
- 未配置不发请求，直接 `AI_NOT_CONFIGURED` 降级。
- 伪造引用、无出处数字、非法 JSON、超时、429、Prompt Injection 均有测试。
- 公开构建无密钥；本地构建密钥不出现在日志/错误/页面文本。

### DEV-06 活动媒体、外链与结构化测量

**改哪里**：
- `src/lib/media.ts`：JPEG/PNG/WebP 魔数校验、≤10MB、Canvas 重编码、去 EXIF/data URI、320px 缩略图。
- `src/lib/hash.ts` 继续复用 SHA-256。
- `src/data/repositories/evidence-repository.ts`：事务加入 `mediaAssets`，校验 `mediaAssetId` 存在、内容哈希和授权。
- `src/components/activity/activity-capture-page.tsx`：真实模式接入照片、外链、多个证据标签；移动端压缩与软键盘适配。
- `src/components/project/measurement-form.tsx`：可保留，但活动完成后应从活动页也能直接记录测量。

**验收**：
- 360×800 下上传照片、写文字、完成活动无横向滚动。
- 文件伪装 MIME 被拒；未授权照片不进入公开 HTML。
- 图片哈希、媒体表和备份清单一致。

### DEV-07 ZIP 备份与原子恢复

**改哪里**：
- `src/lib/zip.ts`：fflate 打包/解包，限制文件数/解压总量，路径穿越文件名净化。
- `src/data/repositories/backup-repository.ts`：manifest/data/media、Zod 校验、引用完整性、媒体哈希、临时表、一次性替换。
- `src/components/workspace/workspace-page.tsx`：接上导出/导入按钮；导出前提示未备份数据；清空工作区输入“清空”并二次确认。

**验收**：
- 完整备份可跨浏览器恢复；缺 manifest、缺媒体、哈希错误、引用缺失全部失败且不覆盖。
- 相同图片只存一份 media 文件；20MB 数据备份 ≤10s（按测试计划目标）。

### DEV-08 项目编辑/归档、清空与数据安全

**改哪里**：
- `project-repository.ts`：`updateProject`、`archiveProject`、`unarchiveProject`、清空/导出提醒。
- `workspace-page.tsx` / 项目详情页：编辑、归档、清空入口。
- `index.html`：核对 CSP `connect-src`；部署方补充 HSTS、nosniff、Referrer-Policy、Permissions-Policy。

**验收**：
- 刷新后项目/指标/活动/报告保留；归档项目不出现在默认列表；清空不影响演示库。
- 备份入口是主入口而非藏于设置。

### DEV-09 E2E、无障碍、性能与隐私回归

**必须新增**：
- `tests/e2e/demo.spec.ts`：E2E-01，至少验证审核状态驱动报告过滤（若 demo 只读，则至少验证只读报告与来源）。
- `tests/e2e/workspace.spec.ts`：E2E-02 完整真实项目到报告。
- `tests/e2e/evidence-history.spec.ts`：E2E-03 版本失效。
- `tests/e2e/consent.spec.ts`：E2E-04 撤回授权。
- `tests/e2e/ai-fallback.spec.ts`：E2E-05 未配置/断网/503。
- `tests/e2e/mobile.spec.ts`：E2E-06 360px 录入。
- `tests/e2e/keyboard.spec.ts`：E2E-07 键盘审核。
- `tests/e2e/security.spec.ts`：E2E-08 XSS/Prompt Injection/文件名。
- axe 检查、减少动效、触控 44px、焦点捕获与返回。

**验收**：`npm run lint && npm run typecheck && npm run test && npm run test:e2e && npm run build` 全绿，axe 无 serious/critical。

### DEV-10 提交与 Session 归档

- 每次 TRAE Session 记录：需求边界、关键提示词、失败尝试、修改文件、测试命令与结果、截图、最终 Session ID。
- 至少 5 个 Session：S1 脚手架/设计系统；S2 本地数据/证据/指标；S3 AI/校验；S4 报告/备份；S5 用户测试/无障碍/部署。
- 不伪造用户、证言、截图、指标或 Session 记录。

## 9. 下一步优先级（按阻断性）

| 优先级 | 任务 | 原因 | 依赖 |
|---|---|---|---|
| P0-1 | DEV-02/03 真实报告快照与导出 | F-07/F-08/F-14，决定核心闭环是否成立 | 先补 DEV-01 便于回归 |
| P0-2 | DEV-04 人工候选结论与审核编辑 | 没有 AI 也能完成 F-04/F-05/F-10 的兜底 | 依赖 report 过滤 |
| P0-3 | DEV-05 AI 全链 | 产品差异化与赛事叙事，但不是记录/导出的硬依赖 | DEV-04 的手动兜底先可用 |
| P0-4 | DEV-07 备份/原子恢复 | F-09/F-11，数据丢失风险 | DEV-06 媒体字段 |
| P0-5 | DEV-06 媒体与活动测量 | F-03/F-13，现场采集完整性 | 证据/媒体 schema |
| P0-6 | DEV-08 项目编辑/归档/清空 | F-02/F-11 | 项目 Repository |
| P0-7 | DEV-09 E2E/axe/性能 | 退出标准，不能靠手工截图替代 | 以上功能至少主链可跑 |
| P0-8 | DEV-01 E2E 基线 | 立即修；不修则后续无法自动回归 | Playwright 浏览器安装 |

## 10. 已知风险和阻碍

| 风险/阻碍 | 影响 | 处理 |
|---|---|---|
| 真实报告未实现 | 参赛核心闭环无法完成 | 先做 `report.ts` + `report-repository.ts` + 路由 |
| AI 全链未实现 | 现场演示可能只能展示静态示例 | 先完成手动结论兜底，再接 AI；不要在 AI 未完成时依赖网络 |
| 报告页是 demo-only | 很容易误把示例报告当作真实功能 | 分开命名：`DemoReportPage` 与 `RealReportPage`；禁止复用 `demoReportCopy` 作为真实数据 |
| 照片/媒体缺失 | F-03/F-13 和备份不完整 | 先做媒体魔数/哈希/授权，再做导出 |
| ZIP 未实现 | 浏览器本地数据丢失风险 | 先实现导入校验和临时表，不直接覆盖 |
| E2E 配置地址不一致 | 无法自动验收 | 统一 `localhost` 或显式 host；安装 Chromium |
| `.env.local` / `dist-local/` 敏感 | 公开交付泄露风险 | 构建检查、截图前检查、勿提交 |
| 父仓库未跟踪本项目 | 提交/回滚风险 | 明确 Git 边界后再提交；不要把父目录无关修改一起带进去 |

## 11. 每次 Session 的更新协议

完成一个任务后，同时更新本台账的以下区域：

1. 第 5 节 P0 矩阵：状态、证据、缺口。
2. 第 6 节阶段判断：只在有代码/测试/验收证据时升级。
3. 第 8 节对应 DEV 任务：勾选完成项，写实际测试命令和结果。
4. 第 10 节风险：关闭项删除或标注已关闭。
5. 追加一条 Session 记录（见下）。

```md
### Session YYYY-MM-DD HH:mm（TRAE Session ID：待填）

- 任务 ID：
- 需求边界：
- 改动文件：
- 失败尝试：
- 验证命令与结果：
- 截图/产物：
- 剩余缺口：
```

## 12. 不可声称“完成”的情形

- 只有演示页可点击，真实 workspace 没有对应功能。
- 只有 schema/表，没有 Repository、页面、测试和刷新后持久化。
- AI 未配置时可以看懂页面，但不能手动录入带引用结论。
- 报告能从演示数据打开，但不能从真实项目生成不可变快照。
- ZIP 按钮存在，但不能导出/恢复或恢复失败会覆盖现有数据。
- 只有单元测试通过，E2E、axe、移动端和公开构建未验证。
- 测试数据、用户数、证言、Session 记录不是真实产生的。
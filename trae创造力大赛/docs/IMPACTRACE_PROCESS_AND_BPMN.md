# 益迹 ImpactTrace 端到端流程与 BPMN

> 分析日期：2026-12-02（Asia/Shanghai）  
> 来源基线：`AGENTS.md`、`docs/PRD.md`、`docs/DEVELOPMENT_DESIGN.md`、`docs/TEST_PLAN.md`、`DESIGN.md`、`docs/UI_CONTRACT.md`  
> BPMN 文件：[impacttrace-end-to-end.bpmn](./impacttrace-end-to-end.bpmn)（BPMN 2.0 XML）  
> 图形预览：[impacttrace-end-to-end.png](./impacttrace-end-to-end.png)（快速查看） / [impacttrace-end-to-end.svg](./impacttrace-end-to-end.svg)（可缩放源图，颜色同时标注当前实现状态）

## 1. 这份 BPMN 表达什么

这份 BPMN 描述的是 **目标业务流程（to-be）**：从公益项目创建，到现场证据采集、AI 候选结论、人工审核、结构化指标、公开/内部报告快照，再到本机备份恢复的完整闭环。

当前代码并未全部实现该流程。BPMN 节点的 `documentation` 字段和 SVG 颜色只用于标注当前实现状态：

| 颜色 | 状态 | 含义 |
|---|---|---|
| 深青绿 | 已实现 | 核心行为已有代码与测试或可验证路径 |
| 琥珀色 | 部分实现 | 已有数据层/演示页/部分 UI，但未满足完整验收标准 |
| 灰色 | 未完成 | 页面、链路或关键规则尚未实现 |

“页面里有一个按钮”不等于功能完成。完整结论以 `PROJECT_PROGRESS_LEDGER.md` 的 P0 验收矩阵、测试证据和 BPMN 节点映射为准。

## 2. 角色与泳道

| 泳道 | 角色 | 职责 |
|---|---|---|
| 用户 / 志愿团队 | 高校志愿团队负责人、小型公益机构项目人员 | 创建项目、记录活动、确认授权、审核结论、选择报告受众、导出报告、备份恢复 |
| 益迹客户端 / 校验层 | 浏览器中的 React 页面、表单、AI 调用与校验逻辑 | 自动保存、脱敏预览、调用 AI、校验 JSON/引用/数字、展示状态和错误降级 |
| AI 服务（外部） | OpenAI-compatible chat completions 接口 | 只从已授权证据中提出候选结论与 gaps，不写最终报告 |
| 本地领域引擎 / IndexedDB | Repository、领域纯函数、Dexie 数据库 | 证据版本、哈希、状态机、引用完整性、指标计算、报告过滤、快照与审计 |

另有独立的“本机数据保护”流程池，包含 ZIP 导出与原子恢复，不与主报告生成流程混在同一条直线中。

## 3. 主干流程说明

1. **创建项目**：用户填写问题、目标、改变假设、服务对象和 1–5 个指标。当前已有项目创建与指标 CRUD；项目编辑、归档尚未实现。
2. **现场记录活动**：用户记录活动基本信息、文字证据，必要时加入照片、外链与结构化测量。当前真实模式支持文字证据和活动自动保存；照片、外链、录入页内结构化测量仍缺失。
3. **自动保存**：客户端把草稿写入本机 IndexedDB，Repository 同步追加审计事件。至少一条证据且授权填写后，活动才可完成。
4. **形成证据版本**：证据写入时生成版本、内容哈希和审计事件。修改证据必须生成新版本，原版本不可覆盖；引用旧版本的 `approved` 结论转 `stale`。
5. **授权与隐私**：AI 处理、内部报告、公开报告、照片公开四类授权按“同对象 + 同用途”追加记录；后记录的 `revoked/declined` 覆盖先前 `granted`。
6. **AI 降级闸门**：AI 未配置、未授权或网络不可用时，直接进入人工整理；不能阻断活动记录、审核、指标或导出。
7. **AI 候选结论**：客户端先脱敏并展示发送预览，再调用 `${LLM_BASE_URL}/chat/completions`；30 秒超时，网络/5xx 最多重试一次；只保存通过证据 ID、原文引用、数字和测量校验的候选结论。
8. **人工审核**：用户逐条核对结论、来源、证据强度、样本量、授权和隐私风险。无引用不能确认；编辑后回到 `pending`；证据变化使旧结论失效。
9. **指标计算**：仅使用 `complete` 且未删除活动的 `current` 测量；累计、最新、比例三种聚合由纯函数计算，缺失数据不得用 AI 推测。
10. **报告过滤**：公开版只保留 `approved`、非高风险、引用证据具有 `public_report` 授权的结论；内部版使用 `internal_report` 授权；高风险内容两种版本均排除。
11. **生成快照**：报告保存项目、指标、结论、测量、证据版本、同意记录、方法版本、生成时间、HTML 和内容哈希；生成后不可原地修改。
12. **导出与版本**：下载单文件 HTML 或打印 PDF；源数据变化后生成新版本，不修改旧报告；导出前再次检查 PII、授权和证据状态。
13. **本机数据保护**：导出 `.impacttrace.zip`；恢复时校验 manifest、Zod schema、引用完整性和媒体哈希，写入临时表后一次性替换；任一步失败不覆盖现有数据库。

## 4. 关键网关与业务规则

| 网关 | 进入条件 | 分支结果 |
|---|---|---|
| `Gateway_EvidenceReady` | 活动草稿是否至少有 1 条证据并完成必要授权 | 否：回到活动记录；是：进入证据版本化 |
| `Gateway_AIMode` | AI 是否已配置、用户是否具有 `ai_processing` 授权、网络是否可用 | 否：手动录入；是：脱敏预览并调用 AI |
| `Gateway_AIOutputValid` | 响应是否通过 JSON、证据 ID、原文引用、数字、测量关联和长度校验 | 否：删除不合格结论并进入手动模式；是：保存 `pending` 候选 |
| `Gateway_ReviewDecision` | 当前结论审核结果 | 需补证：创建证据新版本；继续审核：下一条；全部完成：计算指标 |
| `Gateway_ReportEligible` | 是否存在目标受众可用的已确认内容 | 否：回到审核/授权/补证；是：生成不可变快照 |
| `Gateway_NewVersion` | 用户是否还要生成报告新版本 | 是：选择受众重新生成；否：结束 |
| `Gateway_ArchiveValid` | ZIP manifest、schema、引用和媒体哈希是否全部通过 | 否：拒绝恢复且不覆盖；是：写临时表、原子替换 |

## 5. 状态机摘要

| 实体 | 状态转换 |
|---|---|
| 项目 | `active` ↔ `archived` |
| 活动 | `draft` → `complete`；删除为软删除 `deleted` |
| 测量 | 每个「指标 + 活动」一个 `current`，旧版本为 `superseded` |
| 结论 | `pending` → `approved` / `rejected`；证据变化后 `stale`；编辑后回 `pending` |
| 报告 | 生成即不可变；修改必须递增版本，不覆盖历史 |
| 同意 | 每次授予/撤回追加记录，最新同对象同用途记录有效 |

## 6. BPMN 节点与当前代码状态

| BPMN 节点 | 目标行为 | 当前实现证据 | 状态 |
|---|---|---|---|
| `Task_CreateProject` | 创建、编辑、归档项目与 1–5 指标 | `project-repository.ts` 仅创建/列出；`indicator-repository.ts` CRUD；无项目编辑/归档 | 部分 |
| `Task_CaptureActivity` | 移动端记录活动、文字、照片、链接 | `activity-capture-page.tsx`、`activity-form-mapper.ts` 支持文字；真实模式明确提示照片与测量下一阶段 | 部分 |
| `Task_AutoSaveDraft` | 800ms 防抖自动保存，显示保存状态 | `use-autosave.ts`；活动表单状态提示；集成测试验证活动完成与审计 | 已实现 |
| `Gateway_EvidenceReady` | 至少一条证据才能完成 | `activity-repository.ts#completeActivity`；集成测试覆盖 | 已实现 |
| `Task_CreateEvidenceVersion` | 版本递增、哈希、原版本不变、`stale` 传播 | `evidence-repository.ts`；`repositories.test.ts` 覆盖 stale；真实 UI 无修改证据入口 | 部分 |
| `Task_GrantConsent` | 四种用途授予与撤回 | `consent-repository.ts`、`activity-form-mapper.test.ts`；后续撤回 UI 缺失 | 部分 |
| `Gateway_AIMode` | 未配置/断网降级手动 | `src/ai/config.ts` 仅有配置读取；无 client/UI | 未完成 |
| `Task_RedactPreview` | 手机号/身份证/邮箱/银行卡/URL 参数脱敏并展示预览 | `src/ai/redaction.ts` 不存在 | 未完成 |
| `Task_AIExtract` | Prompt、超时、重试、错误码 | `src/ai/prompt.ts`、`client.ts` 不存在 | 未完成 |
| `Task_ValidateAI` | JSON、引用、数字、测量、长度校验 | `src/ai/validation.ts` 不存在；现有 claim repository 只校验归属 | 未完成 |
| `Task_ManualClaim` | 人工录入带引用的候选结论 | `claim-repository.ts#createManualClaim` 已有；审核页按钮仍提示“后续阶段支持” | 部分 |
| `Task_SavePendingClaims` | 保存 AI/人工候选为 `pending` | 人工结论可落库；AI 导入和 gaps 持久化未实现 | 部分 |
| `Task_ReviewClaims` | 确认、拒绝、编辑、补证、stale | `claim-repository.ts`、`evidence-review-page.tsx` 可确认/拒绝；编辑回退 pending 与补证 UI 缺失 | 部分 |
| `Task_ComputeMetrics` | 三种聚合、零分母、目标 0、软删除排除 | `domain/metrics.ts`、`tests/unit/metrics.test.ts` | 已实现 |
| `Task_FilterReport` | 按受众、授权、风险和状态过滤 | `project-view-model.ts` 有纯函数过滤；真实报告 Repository 缺失 | 部分 |
| `Gateway_ReportEligible` | 无可发布内容时阻止生成并给出补证路径 | 尚未实现真实报告生成入口 | 未完成 |
| `Task_SnapshotReport` | 不可变快照、版本、内容哈希、HTML | `reportSnapshotSchema` 与 Dexie 表存在；`report-repository.ts` 不存在 | 未完成 |
| `Task_ExportReport` | 单文件 HTML、打印、PII 复审、安全下载 | `report-export.ts` 只服务演示页；无 PII 复审/CSP/安全附件响应 | 部分 |
| `Gateway_NewVersion` | 生成新版本而不覆盖旧报告 | 尚未实现 | 未完成 |
| 数据保护流程 | ZIP 导出、校验、临时表、原子替换 | 仅有 fflate 依赖；`lib/zip.ts` 与 `backup-repository.ts` 不存在 | 未完成 |

## 7. 本机数据保护流程

BPMN 的第二个流程池分成两条并行用户触发路径：

1. **导出**：用户触发 → 生成 manifest/data/media → 下载 `impacttrace-backup-YYYYMMDD-HHmmss.zip`。
2. **恢复**：用户选择 ZIP → 校验 manifest/版本/Zod schema/引用完整性/媒体 SHA-256 → 写临时 Dexie 表 → 全部通过后一次性替换 → 任一步失败删除临时数据，现有库不变。

需要额外限制：ZIP 文件数量、总解压大小、路径穿越文件名、媒体 MIME 与实际文件头一致，并在恢复前提示未备份数据。

## 8. 当前流程中的关键缺口

1. 真实报告链路缺失：`#/workspace/reports/:reportId` 路由、报告 Repository、快照与版本生成都不存在；现有报告页仅用于合成示例。
2. AI 链路缺失：当前只有构建期配置读取，没有脱敏、请求、校验、预览或手动降级 UI。
3. 人工候选结论的创建/编辑还没有接到审核页；当前按钮是占位提示。
4. 照片、媒体、外链、EXIF 清理和照片授权还没有接入真实活动流程。
5. 备份/恢复、清空工作区、项目编辑与归档未实现。
6. Playwright 配置与本地 Vite 监听地址不一致，且浏览器二进制未安装，E2E 目前无法执行。

## 9. 如何打开和修改 BPMN

- 推荐用 [bpmn.io](https://demo.bpmn.io/) 或 Camunda Modeler 导入 `impacttrace-end-to-end.bpmn`。
- 文件使用 BPMN 2.0 XML 与 BPMN DI 坐标；`documentation` 字段记录每个节点的当前实现状态和缺口。
- 先改代码或验收口径，再同步 BPMN、`IMPACTRACE_PROCESS_AND_BPMN.md` 与 `PROJECT_PROGRESS_LEDGER.md`，不要只改图不改事实。
- 新增节点时保留 `Task_` / `Gateway_` / `Flow_` 前缀，避免与台账无法对应。

## 10. 验证记录

- BPMN XML 已用 Python `xml.etree.ElementTree` 解析验证：无重复 ID，39 条 sequence flow，所有 DI edge 均有对应 BPMN flow。
- SVG 预览由同一节点/流程定义生成；颜色与台账状态一致。
- 该文件只证明“流程已经设计并落盘”，不证明 P0 功能验收通过。
# UI 契约：OpenDesign 原型

> 状态：生效  
> 适用范围：S01–S09 全部页面、组件、文案与响应式行为  
> 建立日期：2026-12-01

本文件把 OpenDesign 生成的 UI 设计稿固化为开发契约。后续新增或修改界面前必须先读本文件与原型，不得凭印象另做一套视觉。

## 1. 契约来源

| 项 | 值 |
|---|---|
| 原型文件 | [UI_PROTOTYPE.html](./UI_PROTOTYPE.html) |
| 原始位置 | `Open Design/namespaces/release-stable-win/data/projects/d01e00fd-cff7-4b96-a521-f49561c05e6f/index.html` |
| 文件大小 | 93,245 字节 |
| SHA-256 | `7ec5e62e9be712fddfb56f2a4be74026730742fd3bd1708bae396bd3470d9db4` |
| 屏幕 | S01 首页、S02 示例项目、S03 工作台、S04 项目详情、S05 活动记录、S06 证据审核、S07 公开成果卡、S08 内部报告、S09 组件与状态板 |

原型是单文件 HTML，可直接在浏览器打开逐屏对照。修改原型后必须更新上表哈希，并在第 11 节记录变更。

## 2. 权威与优先级

1. 颜色、字体、间距、圆角等设计令牌以 [DESIGN.md](../DESIGN.md) 为准。
2. 页面结构、组件形态、文案、状态表达与响应式行为以 [UI_PROTOTYPE.html](./UI_PROTOTYPE.html) 为准。
3. 业务规则、数据口径与验收标准以 [PRD.md](./PRD.md) 与 [DEVELOPMENT_DESIGN.md](./DEVELOPMENT_DESIGN.md) 为准。
4. 冲突处理：
   - 令牌冲突：以 DESIGN.md 为准，并回头修正原型；
   - 结构或文案冲突：以原型为准；
   - 业务规则冲突：以 PRD 为准，原型随之调整。
5. 原型顶部的「评审导航」`.review-bar` 只用于设计评审，**不是产品 UI，不得实现**。

## 3. 不可偏离的令牌

实现时只允许使用以下值，不得新增颜色、字体或圆角。

| 类别 | 令牌 |
|---|---|
| 背景 | `--canvas #E4EAE4`、`--surface #F8F7F1`、`--surface-raised #F2F4EC`、`--surface-muted #E9EEE6` |
| 文字 | `--ink #17251F`、`--ink-secondary #52645B`、`--ink-tertiary #78837D` |
| 边框 | `--hairline #CBD6CE`、`--border-strong #A8B7AD` |
| 主色 | `--primary #156B5B`、`--primary-hover #0B5044`、`--primary-soft #D6E9E2`、`--on-primary #FFFDF5` |
| 状态 | `--ok #2B6547`、`--warning #8C661A`、`--risk #A53C32`、`--ai #3D5F78` 及对应 soft 色 |
| 焦点 | `--focus #E3A73F` |
| 间距 | 4 / 8 / 12 / 16 / 24 / 32 / 48 / 72 / 96 px |
| 圆角 | `4px`（`--r-sm`）、`8px`（`--r-md`） |
| 阴影 | `--paper`：`0 1px 0 rgba(23,37,31,.05), 0 12px 32px rgba(23,37,31,.06)` |
| 字体 | 正文 `--font-sans`、标题/结论 `--font-serif`、数字/编号 `--font-mono` |

## 4. 组件契约

- **按钮**：主按钮、次按钮、文字按钮、危险按钮、禁用态。最小高度 44px，小号 36px；圆角 4px；无渐变、无阴影、无发光。
- **状态标签**：必须同时使用颜色、图标和文字。结论状态固定为「○ 待确认」「✓ 已确认」「× 已排除」「◌ 待补证」「⊘ 缺授权」「▲ 高风险」。
- **确认印章**：双重细边框、`-1.5°` 旋转、180ms 入场；只用于结论确认，不用于普通标签。
- **source thread**：2px 线、10px 节点；已确认深青绿实线、待补证氧化黄虚线、高风险氧化红。
- **ledger 行**：指标与列表使用开放式行，不加卡片阴影；缺失证据行用虚线下边框。
- **卡片**：只用于结论、来源与报告纸张；`.claim-card` 与 `.paper` 的结构和留白保持原型。
- **提示**：`.notice` 左侧 2px 色条；`.toast` 底部居中、`role="status"`、`aria-live="polite"`。
- **状态行**：加载、成功、失败三种文案与颜色成对出现，不得只靠颜色区分。
- **评审导航与 S09 状态板**：`review-bar` 不进入产品；S09 只作验收参考，不生成用户页面。

## 5. 布局与响应式

- 容器最大 1240px；水平内边距 32px，≤1280px 为 24px，≤767px 为 20px。
- 顶部导航高 64px；≤1024px 隐藏产品导航；≤767px 隐藏「数据保存在本机」，导航高度自适应。
- S01 首屏 55/45 分栏；≤767px 改单列，CTA 按钮全宽，证据卡取消旋转。
- 四步流程在桌面为横排带连接线；≤767px 改纵向列表，隐藏连接线，节点移到左侧。
- 价值主张行桌面为「文案 + 图示」两列；≤767px 单列并隐藏图示。
- 报告纸张保持 A4 比例；打印样式使用 `@media print`，不引入 PDF 库。
- 原型使用 1280 / 1024 / 767px 三个断点；全站断点仍以 AGENTS.md 的 640 / 768 / 1024 / 1280 为准，其中 767 与 768 视为同一断点，不新增其他断点。

## 6. 屏幕清单

| 屏幕 | 目的 | 实现状态 |
|---|---|---|
| S01 首页 | 价值说明、证据片段示意、四步流程、双报告预览 | 已实现 |
| S02 示例项目 | 「银龄数字课堂」合成示例体验 | 已实现 |
| S03 工作台 | 本机项目列表、备份与清空入口 | 已实现（示例数据，备份待数据层） |
| S04 项目详情 | 目标、指标、活动时间线与待审核数 | 已实现 |
| S05 活动记录 | 六节单页活动录入 | 已实现（草稿存本机 localStorage） |
| S06 证据审核 | 结论候选、引用、授权与状态机 | 已实现（前端状态机） |
| S07 公开成果卡 | 对外报告与证据附录 | 已实现 |
| S08 内部报告 | 指标口径、来源编号与方法限制 | 已实现 |
| S09 组件与状态板 | 组件、状态、加载/空/错误验收参考 | 仅参考 |

## 7. 文案规则

- 直接使用原型中的中文文案，不扩写、不改成营销语。
- 禁止「一键洞察」「智能赋能」等措辞，禁止感叹号与 emoji。
- 示例数据固定标注「合成示例数据」；S01 证据卡固定标注「合成示例项目」。
- AI 相关文案必须表达「候选结论、需要人工确认」，不得暗示 AI 自动生成最终报告。

## 8. 交互与无障碍

- 路由使用 hash（`#/`、`#/demo`、`#/workspace`），保证 `file://` 下可导航。
- 所有交互元素有可见焦点环（3px `--focus`），触控目标不小于 44×44px。
- 导航用 `<nav aria-label="产品导航">`；当前页需要 `aria-current="page"`。
- 异步状态使用 `aria-live`；抽屉/弹窗需焦点捕获、Esc 关闭、关闭后焦点返回。
- 支持 `prefers-reduced-motion: reduce`，关闭印章与过渡动画。
- 语义可以增强（如用 `<a>` 替代原型中的 `<button data-go>`），但计算样式必须与原型一致。

## 9. 实现映射

| 原型内容 | 当前实现 |
|---|---|
| 设计令牌与全局基础样式 | [src/styles/globals.css](../src/styles/globals.css) |
| 顶部导航与品牌 | [app-header.tsx](../src/components/layout/app-header.tsx) + `app-header.module.css` |
| S01 首页 | [home-page.tsx](../src/components/home/home-page.tsx) + `home-page.module.css` |
| S02 示例项目 | [demo-page.tsx](../src/components/demo/demo-page.tsx) + `demo-page.module.css` |
| S03 工作台 | [workspace-page.tsx](../src/components/workspace/workspace-page.tsx) + `workspace-page.module.css` |
| S04 项目详情 | [project-detail-page.tsx](../src/components/project/project-detail-page.tsx) + `project-detail-page.module.css` |
| S05 活动记录 | [activity-capture-page.tsx](../src/components/activity/activity-capture-page.tsx) + `activity-capture-page.module.css` |
| S06 证据审核 | [evidence-review-page.tsx](../src/components/evidence/evidence-review-page.tsx) + `evidence-review-page.module.css` |
| S07 公开成果卡 | [public-report-page.tsx](../src/components/report/public-report-page.tsx) + `public-report-page.module.css` |
| S08 内部报告 | [internal-report-page.tsx](../src/components/report/internal-report-page.tsx) + `internal-report-page.module.css` |
| 状态标签、印章、提示、面包屑、ledger | [primitives.tsx](../src/components/ui/primitives.tsx) + `ui.module.css` |
| 合成示例结论与来源 | [demo-content.ts](../src/data/demo-content.ts) |
| hash 路由 | [src/App.tsx](../src/App.tsx) |
| 单文件入口 | [index.html](../index.html)、[vite.config.ts](../vite.config.ts) |

允许用 CSS Modules 拆分样式，但最终视觉必须逐屏对照原型；不得引入组件库或新颜色。

## 10. 偏离流程

1. 先说明偏离原因与影响范围。
2. 更新本契约或原型，并记录新的 SHA-256。
3. 再改实现代码。
4. 无法同步时，以 DESIGN.md 令牌和 PRD 业务规则为准，并在本节记录取舍。

### 10.1 前端阶段的已记录取舍

| 项 | 处理 | 原因 |
|---|---|---|
| 原型 S05「模拟保存失败」、S06「模拟 AI 处理中 / 不可用 / 恢复」按钮 | 不实现 | 属设计评审控件，不属于产品界面；状态与验收集中在 S09 参考 |
| 原型 S03「查看空项目状态」切换 | 不实现 | 同上；空状态待本机数据层接入后由真实数据触发 |
| 原型 S06 顶部 AI 处理中动画与降级按钮 | 仅保留说明文案 | AI 客户端未接入，避免伪造处理状态 |
| S07 纸张右侧「来源 01/02」标注条 | 移除 | 在 1240px 容器内会与右侧控制栏重叠；来源仍以正文内「来源 01/02」链接呈现 |
| S05 草稿保存 | 暂存 `localStorage` 的 `impacttrace-demo-activity-draft` | 本机数据层未接入前的示例持久化，接入 Dexie 后由 Repository 取代 |
| S03 创建项目、导入/导出备份 | 按钮保留，提示「将在本机数据层接入后可用」 | 不伪造备份或项目数据 |

## 11. 变更记录

| 日期 | 变更 | 原型 SHA-256 |
|---|---|---|
| 2026-12-01 | 建立契约，收录 S01–S09 原型 | `7ec5e62e9be712fddfb56f2a4be74026730742fd3bd1708bae396bd3470d9db4` |

## 12. 验收清单

- [ ] S01 在 1440px 与 360px 下与原型逐块一致：首屏、证据卡、四步流程、价值主张、报告预览、信任行。
- [ ] S02 在 1440px 与 360px 下与原型逐块一致：面包屑、项目头、证据准备度、指标 ledger、活动时间线。
- [ ] S03–S08 在 1440px 与 360px 下与原型结构一致，含 S06 列表 / 详情切换与来源抽屉。
- [ ] S06 确认、排除、筛选、来源抽屉可用；S05 授权撤回提示与完成记录校验可用；S07 下载 HTML 与打印 PDF 可用。
- [ ] 页面只出现 DESIGN.md 中的颜色与字体。
- [ ] 所有状态同时具备颜色、图标和文字。
- [ ] 未实现 `.review-bar` 与 S09 状态板。
- [ ] 键盘可完成首页导航，焦点可见，无横向滚动。
- [ ] `prefers-reduced-motion` 下无动画。
- [ ] 单文件 `dist/index.html` 双击打开后视觉与开发服务器一致。

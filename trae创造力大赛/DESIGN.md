---
version: alpha
name: 益迹 ImpactTrace
description: >
  A field-evidence ledger for small nonprofit teams. Cool mineral paper,
  verdigris actions, oxide risk marks, humanist Chinese typography, and a
  source-thread motif connecting claims to evidence. Calm, factual, humane,
  and intentionally not a generic SaaS dashboard.
colors:
  canvas: "#E4EAE4"
  surface: "#F8F7F1"
  surface-raised: "#F2F4EC"
  surface-muted: "#E9EEE6"
  ink: "#17251F"
  ink-secondary: "#52645B"
  ink-tertiary: "#78837D"
  hairline: "#CBD6CE"
  border-strong: "#A8B7AD"
  primary: "#156B5B"
  primary-hover: "#0B5044"
  primary-soft: "#D6E9E2"
  on-primary: "#FFFDF5"
  ok: "#2B6547"
  ok-soft: "#DDEBDF"
  warning: "#6B4D10"
  warning-soft: "#F1E5C8"
  risk: "#A53C32"
  risk-soft: "#F3DDD9"
  ai: "#3D5F78"
  ai-soft: "#DEE8EE"
  focus: "#E3A73F"
typography:
  display:
    fontFamily: "'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', Georgia, serif"
    fontSize: "clamp(38px, 5vw, 64px)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  page-title:
    fontFamily: "'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', Georgia, serif"
    fontSize: "clamp(28px, 3vw, 38px)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  heading:
    fontFamily: "'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: "-0.005em"
  body:
    fontFamily: "'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.75
  body-small:
    fontFamily: "'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
  data:
    fontFamily: "'IBM Plex Mono', 'SFMono-Regular', Consolas, monospace"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.5
    fontFeatureSettings: "'tnum', 'lnum'"
  report-body:
    fontFamily: "'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', Georgia, serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.8
rounded:
  xs: "2px"
  sm: "4px"
  md: "8px"
  lg: "12px"
  pill: "999px"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
  section: "72px"
  hero: "96px"
shadow:
  none: "none"
  focus: "0 0 0 3px {colors.focus}"
  paper: "0 1px 0 rgba(23,37,31,.05), 0 12px 32px rgba(23,37,31,.06)"
components:
  app-shell:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
  top-navigation:
    backgroundColor: "rgba(248,247,241,.84)"
    borderBottom: "1px solid {colors.hairline}"
    height: "64px"
  primary-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
    padding: "12px 20px"
    fontWeight: 600
  secondary-button:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    border: "1px solid {colors.border-strong}"
    rounded: "{rounded.sm}"
    padding: "11px 19px"
  text-button:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    padding: "4px 0"
    textDecoration: "underline"
    textUnderlineOffset: "4px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.sm}"
    padding: "12px 14px"
  claim-card:
    backgroundColor: "{colors.surface}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.md}"
    padding: "20px"
  ledger-row:
    backgroundColor: "transparent"
    borderBottom: "1px solid {colors.hairline}"
    paddingY: "16px"
  status-seal:
    border: "2px double currentColor"
    rounded: "{rounded.sm}"
    padding: "5px 8px"
    fontSize: "12px"
    fontWeight: 650
    transform: "rotate(-1.5deg)"
  source-thread:
    width: "2px"
    color: "{colors.primary}"
    inactiveColor: "{colors.border-strong}"
  metric-number:
    fontFamily: "{typography.data.fontFamily}"
    fontSize: "28px"
    fontWeight: 600
    fontFeatureSettings: "'tnum', 'lnum'"
---

# 益迹 ImpactTrace Design System

## Visual Theme & Atmosphere

The visual reference is a field notebook used by a careful community researcher: mineral-green paper, fine ruled lines, evidence tabs, and punched seals. It should feel observed and accountable, not nostalgic or decorative.

The page does not imitate aged paper, a newspaper, or a corporate dashboard. The memorable element is the **source thread**: a thin path connecting a factual claim to one or more source records. Every major screen uses this motif to explain the product without requiring technical vocabulary.

The interface should feel calm under field conditions: text is easy to scan, actions are explicit, and risk states are visible without alarmist color floods.

## Color Palette & Roles

- `canvas` `#E4EAE4`: page ground; cool mineral green, never beige or cream.
- `surface` `#F8F7F1`: readable paper surface for forms, reports, and focused work.
- `surface-raised` `#F2F4EC`: selected rows, inset evidence sheets, and open panels.
- `ink` `#17251F`: primary text and strong rules.
- `ink-secondary` `#52645B`: explanatory copy and supporting labels.
- `primary` `#156B5B`: primary action, active source thread, approved seal.
- `warning` `#6B4D10`: missing evidence and unresolved information. (Darkened from `#8C661A` to meet WCAG AA 4.5:1 contrast on `warning-soft` and light surfaces.)
- `risk` `#A53C32`: sensitive information, destructive controls, and publication blocks.
- `ai` `#3D5F78`: AI-suggested content and processing state; never purple.
- `focus` `#E3A73F`: visible keyboard focus ring.

Color rules:

- Primary verdigris appears at most three times in one viewport: one primary action, the source thread, and one approved state.
- Warning and risk colors must include a text label and icon; color alone is never sufficient.
- No gradients, neon accents, or translucent glass panels.
- The report uses surface and ink primarily; color appears only in evidence status marks.

## Typography Rules

- Display and report prose use Noto Serif SC or a native Chinese serif fallback. Do not use Playfair Display as the primary face.
- App navigation, controls, and explanatory copy use Noto Sans SC or a native humanist Chinese sans-serif fallback.
- IBM Plex Mono is reserved for evidence IDs, dates, ratios, sample counts, and technical source coordinates.
- Chinese body text should remain between 28 and 38 characters per line where possible.
- Avoid all-caps English labels. If a label is English, use sentence case.
- The wordmark is “益迹” with “ImpactTrace” in a smaller sans-serif line.
- Do not accent a single word in a headline with a different color or italic.

## Component Stylings

- **Primary button:** flat verdigris fill, 4px radius, 12×20px padding. Hover darkens; the label does not change.
- **Secondary button:** transparent with a 1px strong border. Never use gray ghost buttons for important actions.
- **Claim card:** paper surface, 1px hairline, 8px radius, 20px padding. Only conclusions and report artifacts use cards; navigation and metrics remain open ledger rows.
- **Ledger row:** transparent background with a single bottom hairline. Used for metrics, activities, project lists, and evidence facts.
- **Input:** paper surface with 1px border; focus uses a 3px ochre ring plus verdigris border.
- **Status seal:** double border, slight negative rotation, text label, and a small icon. Use only for claim states, not for generic tags.
- **Source thread:** 2px vertical or curved line with 10px circular nodes. Solid for confirmed, dashed for missing evidence, oxide red for high-risk sources.
- **AI suggestion band:** soft blue-gray surface with the text “AI 草稿，等待你的确认”. No sparkle icon and no purple.
- **Evidence source panel:** inset paper surface with ruled quote area, consent line, and privacy label.
- **Metric number:** 28px tabular numeric face; target and sample size remain visible nearby.
- **Report paper:** A4-like paper composition with a 2px ledger margin and evidence notes aligned to the margin.

## Layout Principles

- Desktop content width: 1240px maximum; report paper width: 720px.
- Landing page uses an asymmetric 55/45 split. The left side carries the headline; the right side carries a live evidence-thread composition.
- Workspace and project pages use a 12-column grid with an 8/4 split for main content and evidence status.
- Activity capture uses a 2/1 split: form on the left, sticky evidence summary on the right.
- Evidence review uses three zones at 1440px: 280px claim index, fluid editor, 360px source panel.
- The app shell has a quiet top navigation, not a large dashboard sidebar.
- Section spacing is 72px on desktop and 40px on mobile. The hero uses 96px desktop and 48px mobile.
- Use left alignment for all content. Never center body copy except for short empty states.
- Numbers and status marks align to a consistent right edge within ledger groups.

## Depth & Elevation

- Default surfaces are flat; separation comes from rules and paper tone.
- Only report paper and modal dialogs receive shadow.
- Claim cards use borders, not shadows.
- Hover does not lift or tilt elements.
- Focus is visible with the ochre ring.

## Motion

- Page entry has no stagger or fade-up sequence.
- The source thread may draw once when a claim is opened.
- Confirming a claim plays a 180ms seal-down motion.
- AI processing uses a restrained three-dot progression, not shimmer.
- All motion respects `prefers-reduced-motion`.

## Voice & Content

- Voice: direct, factual, humane, and non-promotional.
- Prefer verbs users recognize: “记录活动”, “查看出处”, “确认结论”, “生成报告”.
- Error copy explains what happened and what remains safe: “AI 响应超时。活动记录已保存在本机，可以继续手动整理。”
- Empty states invite action: “还没有项目。先记录一场真正发生过的活动。”
- Never use exclamation marks, emoji, “一键洞察”, “智能赋能”, or claims that AI proves impact.

## Responsive Behavior

- Breakpoints: 640px, 768px, 1024px, 1280px.
- Mobile is single column and uses a sticky bottom action bar for capture and review.
- At widths below 1024px, the evidence source panel becomes a bottom sheet.
- At widths below 768px, the project 8/4 split stacks; evidence status appears before the activity timeline.
- Tables become stacked ledger rows, not horizontally scrolling grids.
- Report paper scales to viewport width; A4 proportions remain visible.
- Touch targets are at least 44×44px.

## Do's and Don'ts

- Do make the source thread the single memorable visual device.
- Do show the exact claim and the exact source together.
- Do use real Chinese sample content, not lorem ipsum.
- Do distinguish AI suggestion, human approval, missing evidence, and public publication.
- Do leave generous negative space around reports and evidence quotes.
- Don't use gradients, glassmorphism, neon green, purple AI icons, or glowing blobs.
- Don't use a card for every section.
- Don't use stock photos of volunteers, older adults, children, or hands.
- Don't use all-caps eyebrows above headings.
- Don't use excessive badges, arrows after every action, or decorative icon rows.
- Don't make a dashboard whose primary visual is four equal KPI cards.

## Agent Prompt Guide

- Read this file before generating any screen.
- Never invent a new color or typeface outside these tokens.
- Use the source-thread motif on landing, project, evidence review, and report screens.
- Build mobile states for landing, activity capture, evidence review, and report preview.
- Keep AI visible as a review assistant, not the author of final reports.
- Use synthetic project data only.
- Prefer plain text and CSS composition over decorative images.
- Every interactive element must have visible focus and accurate state copy.

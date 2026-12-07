# 设计规范与 Codex 桌面版对齐基准

> [项目首页](../README.md) · [产品规格](PRODUCT_SPEC.md) · [架构蓝图](ARCHITECTURE.md) · [升级适配规范](UPGRADE_ADAPTATION.md) · [模块文档](modules/)
>
> 本文档是 `t3code-enhancer` 的**视觉与交互设计唯一准则**。任何主题、布局、间距、字号、颜色、图标线宽、组件形态的争议，都以本文档记录的 **Codex 桌面版实测值** 裁决；历史对话与早期版本只用于解释“为什么这样做”，不能覆盖 Codex 实测结论。

---

## 0. 文档地位与冲突裁决

| 问题类型 | 第一证据源 | 第二证据源 | 禁止做法 |
| --- | --- | --- | --- |
| 视觉/排版/颜色/间距/图标 | 本机 Codex 桌面版 `webview.asar` 的 CSS/组件代码 | 历史对话中的像素比对记录 | 凭感觉编数值、把“看起来差不多”写进文档 |
| 交互行为 | 本仓库 `lib/patches/*.cjs` + `lib/runtime/*.mjs` 的实际实现 | `tests/verify.cjs` 的断言 | 文档写未实现的功能 |
| T3 Code 宿主兼容 | 当前基线 ASAR 的真实产物 | `targetSpec` 语义指纹 | 写死混淆名、固定 memo 下标 |
| 版本与发版 | `package.json` + `lib/version.cjs` | `docs/MAINTAINER_WORKFLOW.md` | 覆写已公开发布的 tag/ZIP |

**裁决顺序**：Codex 桌面版实测 > 本仓库实现 > 历史设计记录 > 旧文档。旧文档与实现冲突时，先改文档；实现与 Codex 冲突时，登记为“偏差”，经视觉复核后再改实现。

### 取证方法（可复现）

Codex 桌面版以 Windows 官方包为准：

1. 通过 `Get-AppxPackage *Codex*` 找到 `OpenAI.Codex_<版本>_x64__2p2nqsd0c76g0`。
2. 读取 `app/resources/webview.asar`（UI 前端）与 `app/resources/app.asar`（Electron 主进程）。
3. 用仓库自带的 `lib/asar.cjs` 解出 `webview/assets/async/*.css`，检索 `--color-*`、`--text-*`、`--radius-*`、`--font-*`、`--height-*`、`--spacing-*` 等 token。
4. 图标线宽以 `strokeWidth` 在 SVG `viewBox` 中的取值换算：`物理线宽 = strokeWidth × 渲染尺寸 / viewBox`。

本次复核基线：**OpenAI.Codex `26.1201.5006.0`**（2026-12-08 读取）。Codex 升级后需重新复核并在文末登记版本。

---

## 1. 产品设计目标

`t3code-enhancer` 不是“换肤插件”，而是把 T3 Code 的操作体验收敛到 ChatGPT / Codex 桌面版的设计语言，同时保持本地、零依赖、可逆：

1. **像 Codex 桌面版**：阅读节奏、侧栏层级、过程行、输入框、浮层卡片、图标粗细都以 Codex 为参照。
2. **信息密度优先**：不追求大留白，而是在 13–14px 字号下保持清晰的三级墨色与稳定的行高节奏。
3. **一切可逆**：主题、补丁、托盘、去遥测都可以单独关闭或整体卸载；不碰会话数据与模型协议。
4. **模块可组合**：主题、隐私、输入框、对话、工作区五大模块可自由搭配，预设只是一组默认组合。
5. **跨版本可维护**：所有宿主锚点优先语义定位，禁止依赖某一版混淆名；升级适配有固定流程与门禁。

## 2. 从第一个版本继承的设计原则

以下原则来自 v0.1.0 / v1.x 的原始设计记录（历史 README 与开发对话），仍然有效；数值如与 Codex 实测冲突，以第 3 节为准：

- **主阅读栏与右侧面板分离**：主对话保持单列阅读宽度，右侧面板独立成栏，不抢正文视线。
- **三级墨色 + 辅助灰**：正文、次级、三级信息有明确明度差，占位/禁用态再降一级。
- **物理线宽而非 viewBox 数值**：图标按实际渲染尺寸换算线宽，避免大小图标粗细不一致。
- **无硬顶栏线**：主区与侧栏通过底色和圆角分层，不用生硬的分隔线。
- **浮层统一语言**：`+` 菜单、用量、上下文、模型、思考深度等浮层共用同一套圆角、阴影、行高与宽度节奏。
- **侧栏 32px 行高 / 8px 圆角**：搜索框、新聊天、会话行共用一套行节奏。
- **输入框胶囊化**：单行 22px 圆角，多行随高度增长，底部工具栏与附件托架齐平贴合。
- **额度双环语义**：5h 与 7d 两个窗口同心显示，颜色随剩余比例变化，不把“窗口”与“模型”混为一谈。
- **过程行紧凑**：13px / 21px 行高，12px 行间距，图标 14px，子项缩进 24px，展开淡入 200ms。

## 3. Codex 桌面版基准（唯一准则）

### 3.1 字体与排版

| Token / 场景 | Codex 实测值 | 说明 |
| --- | --- | --- |
| `--font-sans-default` | `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` | UI 默认无衬线 |
| `--font-openai-sans` | `"OpenAI Sans", var(--font-sans-default)` | 品牌字体，缺省回退系统字体 |
| `--font-mono-default` | `ui-monospace, "SFMono-Regular", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace` | 代码/等宽 |
| `--text-base` | `13px` | UI 基准字号 |
| `--text-sm` | `12px` | 次级信息、徽标 |
| `--text-xs` | `10px` | 极小标签 |
| `--text-lg` | `16px` | 强调正文 |
| 标题阶梯 | `16 / 18 / 20 / 24px` | `--text-heading-md/lg` 在不同容器下的取值 |
| `--leading-relaxed` | `1.625` | 正文行高 |
| `--font-weight-normal` | `400` | 侧栏标题、正文默认字重 |
| 过程行 | `13px / 21px`，行间距 `12px`（合计 33px） | 历史像素比对 + Codex 组件样式一致 |

> 正文阅读字号在 Codex 桌面版中为 13–14px 区间；本工具正文采用 14px / 24px（Markdown）与 12px / 19px（代码），这是 T3 宿主排版层的既有基准，不强行改成 13px，避免破坏 T3 的 Markdown 节奏。过程行、侧栏、浮层等“增强组件”按 Codex 的 13px 基准执行。

### 3.2 色板与层级（Light / Dark）

| 语义 | Codex Light | Codex Dark | Token |
| --- | --- | --- | --- |
| 主文本 | `#0D0D0D` | `#FFFFFF` | `--color-text` |
| 次级文本 | `#5D5D5D` | `#CDCDCD` | `--color-text-secondary` |
| 三级文本 | `#8F8F8F` | `#AFAFAF` | `--color-text-tertiary` |
| 画布/主表面 | `#FFFFFF` | `#212121` | `--color-surface` |
| 次表面 | `#F9F9F9` | `#131313` | `--color-surface-secondary` |
| 浮起表面 | `#FFFFFF` | `#212121` | `--color-surface-elevated` |
| 边框 | `rgba(13,13,13,.10)` | `rgba(255,255,255,.12)` | `--color-border` |
| 强边框 | `rgba(13,13,13,.15)` | `rgba(255,255,255,.20)` | `--color-border-strong` |
| 强调蓝 | `#3A83F7` | `#3A83F7` | `--color-accent` / `chatgpt-blue-400` |
| 灰阶 0 | `#FFFFFF` | `#0D0D0D` | `--gray-0` |
| 灰阶 50 | `#F9F9F9` | `#131313` | `--gray-50` |
| 灰阶 75 | `#F3F3F3` | `#161616` | `--gray-75` |
| 灰阶 100 | `#EDEDED` | `#181818` | `--gray-100` |
| 灰阶 200 | `#CDCDCD` | `#212121` | `--gray-200` |
| 灰阶 750 | `#282828` | `#B9B9B9` | `--gray-750` |
| 灰阶 1000 | `#0D0D0D` | `#FFFFFF` | `--gray-1000` |

> 说明：Codex 的 webview 同时存在基础 token 与 app 主题上下文。主文本在 app 主题下为 `#0D0D0D` / `#FFFFFF`（本工具对齐此值）；基础样式表中 `--color-text` 另有 `light-dark(var(--gray-750), var(--gray-850))` 的派生写法，用于非 app 面板。取色时必须以实际渲染上下文为准，不能只抄第一条定义。

### 3.3 圆角、间距、阴影

| Token | Codex 值 | 换算 |
| --- | --- | --- |
| `--spacing` | `.25rem` | 4px 基准 |
| `--radius-2xs` | `.125rem` | 2px |
| `--radius-xs` | `.25rem` | 4px |
| `--radius-sm` | `.375rem` | 6px |
| `--radius-md` | `.5rem` | 8px |
| `--radius-lg` | `.625rem` | 10px |
| `--radius-xl` | `.75rem` | 12px |
| `--radius-2xl` | `1rem` | 16px |
| `--radius-3xl` | `1.25rem` | 20px |
| `--radius-4xl` | `1.5rem` | 24px |
| `--corner-radius-scale` | `1.25` | `md` 以上统一放大 1.25×（lg≈12.5px，xl≈15px，2xl≈20px） |
| 输入框圆角 | `calc(var(--spacing) * 5.5)` | 22px（单行）；多行 `calc(*7)=28px` |
| 卡片阴影 | 0.5px 描边 + 柔和扩散阴影 | 主工作区浮卡 |
| 输入框阴影 | `0 0 0 1px rgba(0,0,0,.04), 0 2px 8px rgba(0,0,0,.04), 0 4px 80px 8px rgba(0,0,0,.024)` | 浮起输入框 |

### 3.4 布局尺寸

| 项 | Codex 值 | 备注 |
| --- | --- | --- |
| 侧栏宽度 | `clamp(240px, 275px, min(520px, 100vw - 320px))` | 240–520px 自适应 |
| 聊天列最大宽度 | `--chat-max-width: 800px` | 外层容器口径 |
| 聊天 gutter | `calc(var(--spacing) * 5)` = 20px | 内容与列边缘间距 |
| 工具栏高度 | `46px`（sm 36px / pane 40px） | `--height-toolbar` |
| 标题栏高度 | `calc(var(--spacing) * 11)` = 44px | `--height-titlebar` |
| 会话块间距 | `12px` | `--conversation-block-gap` |
| 工具/助手间距 | `16px` | `--conversation-tool-assistant-gap` |

> T3 Code 原生内容容器为 `max-w-3xl` = `48rem` = **768px**。本工具沿用 T3 的 768px 内容列，可视作 Codex 800px 外层列扣除 gutter 后的阅读口径；两者不是同一层尺寸，禁止直接互相覆盖。若未来要严格复刻 800px 外层列，必须做像素复核并登记。

### 3.5 图标线宽与过程行

Codex 的 SVG 图标以 `viewBox 24` 为主，`strokeWidth` 分布（本次统计 8209 个图标声明）：

| strokeWidth | 占比 | 16px 渲染时的物理线宽 |
| --- | --- | --- |
| `2`（主） | 约 33% | `2 × 16 / 24 ≈ 1.33px` |
| `2.5` | 约 13% | `≈ 1.67px` |
| `1.5` | 约 8% | `≈ 1.0px` |
| 其他 | 1.2 / 1.4 / 1.8 / 2.4 等 | 按同式换算 |

因此“全界面 1.35px”不是 Codex 的真实规则。Codex 的有效线宽是 **约 1.0–1.67px 的分级体系**；本工具主题实际采用 `1.35 / 1.5 / 1.55 / 1.65px` 四档物理线宽，正好覆盖 Codex 的主区间。

过程行实测（历史像素比对，已在 Codex 窗口中复核）：

| 项 | Codex | 本工具 |
| --- | --- | --- |
| 字号/行高 | `13px / 21px` | 同 |
| 行间距 | `12px` | 同（合计 33px） |
| 图标尺寸 | `14px` | 同 |
| 图标到文字 | `24px` | 同 |
| 子项缩进 | `24px`，左侧 1px 竖线 | 同 |
| 三级文字色 | `#0D0D0D / #5D5D5D / #8F8F8F`（深色 `#FFF / #CDCDCD / #AFAFAF`） | 主题 `--cx-ink-*`（见偏差登记） |
| 悬停 | 文字/图标变最深色，箭头淡入 | 同 |
| 展开 | 箭头旋转 90° 并保持可见，内容 200ms 淡入 | 同 |

## 4. 本工具的实现映射

### 4.1 主题三层

`themes/chatgpt-app.json` 的 `css` 字段严格按两个边界注释分层：

- **Layer 1 — 官方稳定层**：`/* === LAYER 1: ... */` 到 `/* === LAYER 2: ... */` 之前。只使用 T3 Code 主题文档白名单选择器（配色 token、图标线宽、正文/代码排版、表单四态）。`--official` 通过 `extractOfficialTheme()` 截断此处，生成纯官方主题。
- **Layer 2 — 面板精修层**：侧栏层次、活动树一级平铺、文件预览/浏览器/终端细节、改动摘要卡。
- **Layer 3 — 组件伴生层**：`+` 菜单、行内 Diff、三段文件栏、启动台、新聊天布局等增强组件。

**铁律**：两个边界注释不能被删改；Layer 1 不得引用增强组件类名；Layer 3 不得依赖某一个 T3 版本的混淆类名。

### 4.2 Token 映射（T3 ↔ 本工具 ↔ Codex）

| 语义 | T3 主题 token | 本工具 `--cx-*` | Codex 基准 |
| --- | --- | --- | --- |
| 主文本 | `text` | `--cx-ink-1` | `#0D0D0D` / `#FFF` |
| 次级文本 | `textMuted` | `--cx-ink-2` | `#5D5D5D` / `#CDCDCD` |
| 三级文本 | `secondaryLabel` | `--cx-ink-3` | `#8F8F8F` / `#AFAFAF` |
| 占位/禁用 | `placeholder` | `--cx-ink-4` | 约 `#AFAFAF` |
| 主表面 | `surface` | `--cx-surface` | `#FFF` / `#212121` |
| 侧栏底 | `sidebar` | `--cx-side` | `#F9F9F9` / `#131313` |
| 卡片/气泡 | `messageSurface` | `--cx-bubble` / `--cx-card` | `#F4F4F5` / `#2F2F32` |
| 选中/悬停 | `sidebarRowSelected` / `sidebarRowHover` | `--cx-selected` / `--cx-hover` | 约 4–6% 墨色叠加 |
| 边框 | `border` | `--cx-line` | 10% / 12% 透明度 |
| 强调色 | `accent` | `--cx-accent` | `#3A83F7` |
| 发送按钮 | `messageAction` | `--cx-send-bg` | 主文本反色 |

### 4.3 当前偏差登记（必须显式记录）

| ID | 项 | Codex 基准 | 本工具现状 | 处理 |
| --- | --- | --- | --- | --- |
| D-01 | 内容列宽度 | 外层 800px，gutter 20px | T3 原生 `max-w-3xl` 768px | 口径不同，暂不覆盖；如需严格复刻先做像素复核 |
| D-02 | 次级/三级墨色 | `#5D5D5D` / `#8F8F8F`（深色 `#CDCDCD` / `#AFAFAF`） | `#46464E` / `#66666E`（深色 `#B8B8C0` / `#94949E`） | 当前偏深、偏冷；属历史可读性调校，待视觉复核后决定是否回归 Codex 值 |
| D-03 | 深色主文本 | `#FFFFFF` | `#ECECEC` | 避免纯白刺眼；保留，需在主题注释中标注为有意偏离 |
| D-04 | 强调蓝 | `#3A83F7` | `#2563EB`（深色 `#60A5FA`） | 当前更饱和；若要求严格对齐 Codex，改为 `#3A83F7` 并复核按钮/链接/环图对比度 |
| D-05 | 图标线宽文案 | 分级 1.0–1.67px | 实际 1.35/1.5/1.55/1.65px | 已对齐；本文档与 README 不再写“全界面 1.35px” |
| D-06 | 卡片圆角 | 主卡 16px；浮层 xl≈15px | 主卡 16px；浮层 14px | 基本一致，保留 |

> 偏差只能在**视觉复核**后调整。任何“顺手改一下”的配色/间距改动，必须先在本表登记，再改代码。

## 5. 设计决策记录（考古结论）

- **2026-11（Codex 对齐轮）**：早期主题的数值是凭观感写的，导致 T3 过程行选择器全部落空；改为从 Codex `app.asar` 读取真实 CSS/组件代码后，才对齐 13px/21px、三级墨色、24px 缩进与 200ms 展开。
- **图标线宽**：Codex 在 15–16px 图标上的有效笔画约 1.7px；T3 统一 1.35px 会显得偏细。现主题改为四档线宽，而不是全界面一个值。
- **输入框/卡片**：Codex 主工作区是浮在侧栏底色上的圆角卡片（约 16px 圆角、细边、柔和阴影），不是平铺加硬分隔线；主题据此调整。
- **额度双环**：外环 7d 陶土橙、内环 5h 翡翠绿，低额度自动转警告橙/红；这是本工具的自定义语义色，Codex 没有同款组件，保留本工具定义，但圆环粗细、字号、间距服从 Codex 的组件语言。
- **768px 与 296px**：来自早期对 T3 主内容列与右侧面板的测量，不是 Codex token；文档中不再把它们写成“Codex 数值”。

## 6. 变更规则

1. 改主题或 UI 运行时前，先读本文档与对应模块文档。
2. 新数值必须能在 Codex `webview.asar` 中找到 token/组件依据，或在本表登记为有意偏离。
3. 改 Layer 1 边界、官方层 token 或托管识别逻辑时，必须同步更新 `docs/modules/theme.md` 与测试。
4. 每次 Codex 大版本更新后，重新做第 0 节的取证，并在本节追加版本与差异。
5. 文档里的数值必须与实现一致；`npm run preflight` 只能校验版本号与 Marker，视觉数值靠评审与本文档约束。

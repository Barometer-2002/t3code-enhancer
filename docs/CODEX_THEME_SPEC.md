# Codex 桌面版主题设计规范（硬性）

> [设计规范](DESIGN_SPEC.md) · [主题模块](modules/theme.md) · [架构蓝图](ARCHITECTURE.md) · [升级适配规范](UPGRADE_ADAPTATION.md) · [开发者约束](../AGENTS.md)
>
> 本文是主题与 UI 运行时改动的**硬性检查表**。完整测量数据、取证方法与偏差登记见 [DESIGN_SPEC.md](DESIGN_SPEC.md)；本文只保留每次改动都必须逐条核对的结论。

## 1. 唯一基准

- 以 **本机 Codex 桌面版实际窗口** 确定配色、排版和组件形态，结合该版本 `webview.asar` 查找生效规则。遇到显示差异先按 [桌面渲染验收](DESIGN_SPEC.md#桌面渲染验收) 对照实际窗口。
- 历史对话、旧文档、旧主题只用于解释意图；与 Codex 实测冲突时，以实测为准。
- 任何有意偏离必须登记在 [DESIGN_SPEC.md §4.3](DESIGN_SPEC.md#43-当前偏差登记必须显式记录)，写清原因与待复核项。

## 2. Codex 关键参考值

| 项 | 值 |
| --- | --- |
| 主文本 / 次级 / 三级 | `#0D0D0D` / `#5D5D5D` / `#8F8F8F`（深色 `#FFF` / `#CDCDCD` / `#AFAFAF`） |
| 画布 / 次表面 | `#FFFFFF` / `#F9F9F9`（深色 `#212121` / `#131313`） |
| 边框 | 10% 墨色（深色 12% 白） |
| 强调蓝 | `#3A83F7` |
| 字体 | Windows 对话区实测为 Segoe UI（拉丁、数字）+ Noto Sans SC（中文），后备 Microsoft YaHei UI。源码里的 `"OpenAI Sans"` 声明在对话区没有命中，主题不用它 |
| 等宽 | `"SF Mono", "SFMono-Regular", Menlo, Consolas, "Liberation Mono", "Microsoft YaHei UI", monospace`（不要以 `ui-monospace` / `Cascadia Mono` 打头） |
| 字号 | 对话正文实测 `14px / 22.75px`。源码回退值（对话 `13px`、代码 `12px`）会被应用设置覆盖，不能当实测值。标题 `16/18/20/24px` |
| 会话墨色（浅色实测） | 正文 `#1A1C1F`，过程行与过程图标 `#8A8F96`，输入占位 `#C5C7CB` |
| 圆角 | 8 / 12.5 / 15 / 20 / 24px（`--corner-radius-scale:1.25`） |
| 输入框圆角 | 22px（单行）/ 28px（多行） |
| 工具栏 / 标题栏 | 46px / 44px |
| 聊天列 | 外层 `max-width: 800px`，gutter 20px；T3 原生内容列 768px |
| 图标有效笔画 | 主 `strokeWidth: 2`、重 `2.5`、轻 `1.5`（24 viewBox）；物理约 1.33 / 1.67 / 1.0px |
| 过程行 | 14px / 22px，展开子项行距 33px，图标 16px，文字起点 +24px，子项文字 +48px，展开 200ms |

## 3. 三层主题铁律

`themes/chatgpt-app.json` 的 `css` 严格按两个边界注释分三层：

1. **Layer 1 官方稳定层**：`/* === LAYER 1:` 到 `/* === LAYER 2:` 之前；只能用 T3 Code 官方主题文档白名单选择器。`--official` 通过 `extractOfficialTheme()` 截断此处。
2. **Layer 2 面板精修层**：侧栏、活动树、文件预览/浏览器/终端。
3. **Layer 3 组件伴生层**：`.t3e-*` 增强组件与 0.1.14 适配规则。

禁止：删改边界注释、Layer 1 写入 `.t3e-*`、Layer 3 依赖某一版混淆类名。

## 4. T3 Code 0.1.14 必做适配

- **字号跟随外观滑块**：`<html>` 根字号由「界面字号」控制，主题字号使用 `rem` 或宿主字号变量。清晰度问题须核对实际字体、缩放和合成，字号声明只说明排版输入。
- **分别控制字号**。会话正文使用 rem，输入框保留宿主提示词字号设置。代码块和 Shell 输出使用 `var(--font-size-code, 0.75rem)`，Diff 使用宿主注入的 `--diffs-font-size`。
- **灰度抗锯齿**：主题用 `body { will-change: transform; }` 让 Windows 走灰度渲染，与 Codex 一致；不改 Electron 启动参数。删掉它会回到带彩色边缘的渲染。
- **像素对齐**：根字号 15px 时 rem 内边距是小数，会改变字形抗锯齿。会话列左外边距取整，行内边距用整数 px。
- **长度上限**：宿主会静默丢弃超过 100000 字符的主题 CSS，整份主题失效。加规则前先看长度。
- **等宽字体**：不要把 `ui-monospace` / `Cascadia Mono` 排在宿主字体栈之前；保留 `Microsoft YaHei UI` 作为中文回退。
- **中文字体**：字体栈里 `Noto Sans SC` 必须排在 `Microsoft YaHei UI` 之前。本机缺这个字体时回退雅黑，像素一致性随之失效。
- **WorkRow**：0.1.14 的 `Ku`/`Ju` 在折叠时仍渲染空的第二个容器；主题必须用 `[data-v2-item-type] > div:nth-child(2):empty { display: none }` 隐藏，避免空框；展开时 `div.pb-2.ms-1` 外层必须清零 padding/边框/背景，让内层卡片独占边框，避免双层框。
- **侧栏行**：新增 `data-testid="sidebar-draft-row"` / `"sidebar-row-folder"`；它们要复用 `sidebar-row-card` / `sidebar-row-slim` 的 9px 圆角、白色激活卡片与阴影节奏。
- **详情块**：0.1.14 使用 `data-thread-details-block-id`（不是 `data-thread-details-block`）。
- **Shadow DOM**：`@pierre/diffs` / `@pierre/trees` 的外部 CSS 无法穿透；只能通过主题 `colors` / `variants` 角色与可继承变量（`--diffs-*`、`--trees-*`、`--font-size-code`）控制。
- **引用芯片**：`data-assistant-citation-chip` 使用 12px 辅助层级，不抢正文。
- **PR 汇总卡**：0.1.14 使用 `data-pull-request-summary-scroll` / `data-pull-request-summary-section`；字号按 13px 主行、12px 辅助，分隔线使用 `--cx-line-soft`。
- **代码/Diff 行高**：`--diffs-line-height` 按 `--diffs-font-size × 1.8` 设置，避免写死 19px 导致不同代码字号下比例失真。

## 5. 改动检查表

- [ ] 新数值有 Codex `webview.asar` 的 token/组件依据，或已登记为有意偏离。
- [ ] 字号使用 rem/变量，无新增小数 px。
- [ ] 三层边界注释完整；Layer 1 无 `.t3e-*`。
- [ ] 0.1.14 选择器（sidebar-draft-row / folder、`data-thread-details-block-id`、WorkRow `:empty`）未被破坏。
- [ ] 等宽字体栈没有把 `Cascadia Mono` 放在宿主字体之前。
- [ ] 主题 CSS 长度小于 100000 字符。
- [ ] `npm run test:unit` 与 `npm test` 通过；视觉改动补跑 `npm run test:e2e`。
- [ ] 用 Codex 和 T3 Code 的桌面窗口，按[逐项对照规则](DESIGN_SPEC.md#逐项对照规则)为每个受影响的部件记录字体与字重、字号、渲染、字间距、行间距、颜色和对齐。对同文、同宽、同状态样本做原始像素叠加。
- [ ] 记录实测范围和待验项。主题文件已同步、CSS 计算值和隔离浏览器用例各自报告，桌面验收状态由实际窗口证据决定。
- [ ] 同步更新 [modules/theme.md](modules/theme.md) 与 [DESIGN_SPEC.md](DESIGN_SPEC.md) 的偏差登记。

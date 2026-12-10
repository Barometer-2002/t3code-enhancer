# 模块：主题（theme）

> [模块索引](README.md) · [设计规范](../DESIGN_SPEC.md) · [功能详解 §1](../FEATURES.md#1-整体界面重塑与双模主题)

## 1. 定位

主题模块只负责**视觉**：配色、字体、圆角、阴影、间距、图标线宽、组件外观。它不注入 JS，不改客户端归档；通过 T3 Code 的原生主题机制生效，因此可以热切换、无需退出客户端。

- 源文件：`themes/chatgpt-app.json`
- 托管逻辑：`lib/theme-manager.cjs`
- 归属 Pack：`theme`（无原子补丁）

## 2. 用户可见行为

- 明暗双模 ChatGPT App 风格；主工作区是浮在浅灰侧栏上的圆角卡片，无硬顶栏分隔线。
- 全界面图标按渲染尺寸使用 1.35 / 1.5 / 1.55 / 1.65px 四档物理线宽（不是单一 1.35px）。
- **字号跟随 T3 外观滑块**。字号使用 rem 或宿主变量。0.1.14 的 `<html>` 根字号由「界面字号」控制，代码块跟随「代码字号」。
- 侧栏搜索、新聊天、会话行统一 32px 行高与 8px 圆角；主阅读栏保持 T3 原生 768px 内容列。
- **0.1.14 结构适配**：`sidebar-draft-row` / `sidebar-row-folder` 复用白色激活卡片节奏；折叠态 WorkRow 的空第二个容器用 `:empty { display:none }` 隐藏，避免每条工具行下方多出空框；展开态 `div.pb-2.ms-1` 外层清零 padding/边框/背景，让内层卡片独占边框，避免双层框；详情块使用 `data-thread-details-block-id`。
- **PR 汇总卡**：`data-pull-request-summary-scroll` / `data-pull-request-summary-section` 使用 13px 主行、12px 辅助与 `--cx-line-soft` 分隔线；`--diffs-line-height` 按 `--diffs-font-size × 1.8`。
- **整轮改动卡**：时间线运行时的 `.t3e-turn-changes` 使用 `.875rem` 字号、`.5rem` 圆角、主题分隔线及宿主增删配色。桌面对照待验。
- **字体栈**：启用主题时，界面用 Segoe UI + Noto Sans SC，后备 Microsoft YaHei UI 等，与 Codex Windows 对话区实测一致。输入框单独设置的字体和宿主指定的等宽字体继续生效。
- **灰度渲染与像素对齐**：`body { will-change: transform; }` 取得灰度抗锯齿；会话列左外边距取整、行内边距固定 4px。
- **工作耗时对齐**：运行中和完成后的耗时文字均从回复正文左缘起排。完成行的按钮保留 4px 内边距，外层左侧归零。
- **过程行图标**：16px；终端、锤子、铅笔用 CSS `d:` 换成接近 Codex 的外形。
- **阅读排版**：根字号 15px 时，正文和气泡为 14px / 22.75px，正文普通段距为 14px。展开的思考内容与正文同字号、同行高，墨色稍浅。增删行数（工具栏、文件列表、时间线）统一用正文字体、12px 与等宽数字。Windows 顶部窗口栏高度跟随系统标题栏（托盘补丁将其设为 32px，未装时为 40px）。左右互换后外圆角在左侧工作区面板上。运行中与已完成的工作耗时、工具组和命令子项共用 14px / 22px 的过程字号与墨色。行尾时间戳用 12px / 18px。展开的子项按 24px 最小行高加 9px 间隔排布（行距 33px）。运行中的单行命令图标与标签垂直居中。侧栏标题为 14px / 20px。普通阅读文字使用零额外字距。输入框跟随提示词字号，行内代码跟随正文比例，代码块和 Shell 使用独立代码字号和 1.5 倍行高。
- Windows 工作区的会话工具栏和右栏标签栏共用 42px 行高，按钮仍为 28px。
- `+` 菜单、用量/上下文浮层、模型面板、思考深度滑块使用统一的 288px 宽度、14px 圆角、8px 行底纹语言。
- 输入框单行 22px 圆角，多行随高度增长；底部托架与输入框上沿齐平贴合。
- 卸载时精准恢复用户原本的 `defaultTheme` 与主题时间戳；用户自制同名主题先备份，不静默覆盖。

## 3. 三层结构

`themes/chatgpt-app.json` 的 `css` 字符串严格依赖两条边界注释：

| 层 | 边界 | 内容 | 可替换性 |
| --- | --- | --- | --- |
| Layer 1 官方稳定层 | `/* === LAYER 1: ... */` 起，到 `/* === LAYER 2: ... */` 前 | 只使用 T3 Code 官方主题文档白名单选择器：配色 token、图标线宽、Markdown 排版、代码块、表单四态 | `--official` 截断此处生成纯官方主题；不得引用增强组件类名 |
| Layer 2 面板精修层 | `/* === LAYER 2: ... */` 之后 | 侧栏层次、活动树一级平铺、文件预览/浏览器/终端 | 允许随 T3 版本调整；必须使用稳定 data 属性或官方 token |
| Layer 3 组件伴生层 | Layer 2 之后、由 `/* 3.x */` 注释分区 | `+` 菜单、行内 Diff、三段文件栏、启动台、新聊天托架等增强组件 | 只能配合本工具的补丁/运行时；不得依赖混淆类名 |

**铁律**：两条边界注释不能删改；`extractOfficialTheme()` 依赖它们截断。Layer 1 不得写入 `.t3e-*` 选择器。

## 4. 主题与 `--cx-*` 变量

在 T3 Code 的「设置 → 外观」复制 **ChatGPT App**，再在副本里编辑浅色和深色配色。主题 CSS 从宿主提供的 `--app-theme-*` 读取颜色，组件仍统一使用 `--cx-*`。默认色值以主题 JSON 的 `colors` 和 `variants.dark` 为准。

| 区域 | T3 Code 颜色角色 | CSS 变量 |
| --- | --- | --- |
| 正文、过程和计时、占位 | `messageForeground`、`secondaryLabel`、`placeholder` | `--cx-prose`、`--cx-process`、`--cx-ink-4` |
| 工具栏图标、侧栏次级文字 | `toolbarControlForeground`、`sidebarMutedForeground` | `--cx-ink-2`、`--cx-ink-3` |
| 主背景、侧栏、卡片、气泡 | `canvas`、`sidebar`、`codeBackground`、`messageSurface` | `--cx-surface`、`--cx-side`、`--cx-card`、`--cx-bubble` |
| Shell 底色和文字 | `terminalBackground`、`terminalForeground` | `--cx-shell-bg`、`--cx-shell-ink` |
| 强调色、发送按钮 | `accent`、`messageAction`、`messageActionForeground` | `--cx-accent`、`--cx-send-bg`、`--cx-send-fg` |
| 选中、悬停、边线 | `sidebarRowSelected`、`sidebarRowHover`、`border` | `--cx-selected`、`--cx-hover`、`--cx-line` |
| 警告、错误和删除 | `warning*`、`error*` | `--cx-warning*`、`--cx-error*` |

需要单独调某个组件时，可在副本的 CSS 末尾追加 `:root { --cx-process: #6b7280; }`，深色可用 `.dark` 覆盖。T3 Code 0.1.14 的颜色编辑器没有独立的 Diff 新增色，使用 `--cx-diff-add` 和 `--cx-diff-add-ink` 自定义。

## 5. 托管与事务

`lib/theme-manager.cjs` 的核心约束：

1. **归属识别**：只有 `.t3code-enhancer-theme-state` 元数据匹配，或现有 `chatgpt-app.json` 命中 `KNOWN_HISTORICAL_THEME_HASHES` SHA-256 白名单，才认定为本工具托管；否则视为用户主题，先备份为 `chatgpt-app.json.before-enhancer`，绝不静默覆盖。
2. **原子写入**：`writeFileAtomic` / `writeBinaryAtomic` 先写临时文件再 rename；`resolveAtomicWriteTarget()` 处理跨目录/权限场景。
3. **主题事务**：`prepareThemeTransaction()` 在 ASAR 替换前完成校验与暂存；遇到 `settings.json` 目录占位（`EISDIR` / `ENOTDIR`）直接中止；提交失败触发 `rollback()`，恢复原主题与 `defaultTheme`。
4. **卸载恢复**：`uninstallTheme()` 读取元数据中的原 `defaultTheme` 与时间戳，精准还原；只删除本工具托管的文件。

## 6. 升级锚点

- 主题 JSON 本身不依赖 T3 混淆名；但 Layer 2/3 的 CSS 选择器依赖 T3 的 `data-slot`、`data-*`、官方 token。每次 T3 升级后必须用真实客户端复查：
  - 侧栏/主区浮卡结构是否仍有对应 `data-slot`；
  - 输入框、文件预览、浏览器、终端的 DOM 是否变化；
  - `--cx-*` 变量是否仍被正确继承。
- 选择器优先级：官方 token > 稳定 `data-*` > 结构选择器 > 短类名。禁止新增 `.css-xxxx` / 混淆类名。
- `--official` 的 Layer 1 提取必须始终保持可通过 `extractOfficialTheme()` 的测试。
- 所有 `font-size` 使用 rem 或 `var(--font-size-code, …)`，禁止新增小数 px 字号；`@media` 断点不受此限制。

## 7. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| `tests/verify.cjs` Suite 1 | 主题三层分离、`--official` 提取、边界注释 |
| Suite 3.x | 主题托管识别、历史哈希白名单、备份/恢复 |
| Suite 12.5 / 14 / 16 | 主题在真实构建产物中的关键选择器与样式标记 |
| `tests/e2e-real.cjs` | 隔离 T3 服务与无界面 Chromium 的主题切换、明暗模式、侧栏、启动台和窄窗布局 |
| [桌面渲染验收](../DESIGN_SPEC.md#桌面渲染验收) | 两端实际窗口、同文叠加、颜色取样、实际字体与完整组件布局 |

## 8. 边界与风险

- 主题不能改变 T3 的 DOM 结构；需要新组件时必须走补丁 + 运行时。
- Layer 1 写入增强类名会导致 `--official` 主题混入无效选择器，必须评审。
- 用户自制主题与官方主题可能同名；托管识别只能靠元数据/哈希，不能靠变量名弱匹配。
- 深色主题下 `--cx-*` 的透明度叠层要单独复核，不能直接复用浅色值。
- 宿主会静默丢弃超过 100000 字符的主题 CSS。当前长度接近上限，新增规则前要先腾空间。

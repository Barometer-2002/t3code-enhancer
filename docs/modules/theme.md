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
- **字号跟随 T3 外观滑块**：字号统一使用 rem 或 `var(--font-size-code, …)`，不再写死 `13.5px / 12.5px` 等小数字号；0.1.14 的 `<html>` 根字号由「界面字号」控制，代码块跟随「代码字号」。
- 侧栏搜索、新聊天、会话行统一 32px 行高与 8px 圆角；主阅读栏保持 T3 原生 768px 内容列。
- **0.1.14 结构适配**：`sidebar-draft-row` / `sidebar-row-folder` 复用白色激活卡片节奏；折叠态 WorkRow 的空第二个容器用 `:empty { display:none }` 隐藏，避免每条工具行下方多出空框；展开态 `div.pb-2.ms-1` 外层清零 padding/边框/背景，让内层卡片独占边框，避免双层框；详情块使用 `data-thread-details-block-id`。
- **PR 汇总卡**：`data-pull-request-summary-scroll` / `data-pull-request-summary-section` 使用 13px 主行、12px 辅助与 `--cx-line-soft` 分隔线；`--diffs-line-height` 按 `--diffs-font-size × 1.8`。
- **字体栈**：主题优先 `"OpenAI Sans"`（Codex 自带字体，可从 `webview.asar` 提取后在本机安装；未安装时自动回退 Segoe UI / Microsoft YaHei UI）。等宽字体按 Codex 顺序 `"SF Mono" → "SFMono-Regular" → Menlo → Consolas → "Liberation Mono"`，不再以 `ui-monospace` / `Cascadia Mono` 打头。
- `+` 菜单、用量/上下文浮层、模型面板、思考深度滑块使用统一的 288px 宽度、14px 圆角、8px 行底纹语言。
- 输入框单行 22px 圆角，多行随高度增长；底部托架与输入框上沿齐平贴合。
- 卸载时精准恢复用户原本的 `defaultTheme` 与主题时间戳；用户自制同名主题先备份，不静默覆盖。

## 3. 三层结构

`themes/chatgpt-app.json` 的 `css` 字符串严格依赖两条边界注释：

| 层 | 边界 | 内容 | 可替换性 |
| --- | --- | --- | --- |
| Layer 1 官方稳定层 | `/* === LAYER 1: ... */` 起，到 `/* === LAYER 2: ... */` 前 | 只使用 T3 Code 官方主题文档白名单选择器：配色 token、图标线宽、Markdown 排版、代码块、表单四态 | `--official` 截断此处生成纯官方主题；不得引用增强组件类名 |
| Layer 2 面板精修层 | `/* === LAYER 2: ... */` 之后 | 侧栏层次、活动树一级平铺、文件预览/浏览器/终端、改动摘要卡 | 允许随 T3 版本调整；必须使用稳定 data 属性或官方 token |
| Layer 3 组件伴生层 | Layer 2 之后、由 `/* 3.x */` 注释分区 | `+` 菜单、行内 Diff、三段文件栏、启动台、新聊天托架等增强组件 | 只能配合本工具的补丁/运行时；不得依赖混淆类名 |

**铁律**：两条边界注释不能删改；`extractOfficialTheme()` 依赖它们截断。Layer 1 不得写入 `.t3e-*` 选择器。

## 4. 主题与 `--cx-*` 变量

Layer 2/3 组件统一使用 `--cx-*` 变量，而不是散落硬编码色值：

| 变量 | Light | Dark |
| --- | --- | --- |
| `--cx-ink-1` | `#0D0D0D` | `#ECECEC` |
| `--cx-ink-2` | `#46464E` | `#B8B8C0` |
| `--cx-ink-3` | `#66666E` | `#94949E` |
| `--cx-ink-4` | `#9A9AA2` | `#6A6A74` |
| `--cx-surface` | `#FFFFFF` | `#212121` |
| `--cx-side` | `#F9F9F9` | `#171717` |
| `--cx-card` | `#F7F7F8` | `#171717` |
| `--cx-chip` | `#ECECEF` | `#2F2F32` |
| `--cx-bubble` | `#F4F4F5` | `#2F2F32` |
| `--cx-hover` | `rgba(0,0,0,.045)` | `rgba(255,255,255,.06)` |
| `--cx-selected` | `#EBEBED` | `#2F2F32` |
| `--cx-line` | `rgba(0,0,0,.08)` | `rgba(255,255,255,.095)` |
| `--cx-line-soft` | `rgba(0,0,0,.055)` | `rgba(255,255,255,.06)` |
| `--cx-rail` | `rgba(0,0,0,.10)` | `rgba(255,255,255,.13)` |
| `--cx-rail-hover` | `rgba(0,0,0,.24)` | `rgba(255,255,255,.28)` |
| `--cx-accent` | `#2563EB` | `#60A5FA` |
| `--cx-accent-hover` | `#1D4ED8` | — |
| `--cx-accent-bright` | `#3B82F6` | — |
| `--cx-accent-soft` | `rgba(37,99,235,.10)` | — |
| `--cx-link` | `#2563EB` | — |
| `--cx-send-bg` / `--cx-send-fg` | `#0D0D0D` / `#FFFFFF` | `#FFFFFF` / `#0D0D0D` |

与 Codex 基准的偏差（更深的次级墨色、不同的强调蓝、深色主文本非纯白）登记在 [DESIGN_SPEC.md §4.3](../DESIGN_SPEC.md#43-当前偏差登记必须显式记录)。改这些值前先复核，不要“顺手调”。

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
| Suite 10 / 14 | 主题在真实构建产物中的关键选择器与样式标记 |
| `tests/e2e-real.cjs` | 五款内置主题切换、明暗模式、侧栏/启动台/窄窗视觉 |

## 8. 边界与风险

- 主题不能改变 T3 的 DOM 结构；需要新组件时必须走补丁 + 运行时。
- Layer 1 写入增强类名会导致 `--official` 主题混入无效选择器，必须评审。
- 用户自制主题与官方主题可能同名；托管识别只能靠元数据/哈希，不能靠变量名弱匹配。
- 深色主题下 `--cx-*` 的透明度叠层要单独复核，不能直接复用浅色值。

# 模块：工作区浮窗与标签页（floating-panels）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

把 T3 Code 的右侧工作区升级为可自由组织的浮窗系统：标签向下拖出浮窗、八方向缩放、边缘磁吸、多窗防重叠、拖回归位；全屏主对话可转浮窗/胶囊；主侧可一键互换；浏览器浮窗随宽度响应式排版。

本模块包含 7 个原子补丁：

| 补丁 | Marker | 目标 |
| --- | --- | --- |
| `workspace-floating-panels` | `T3_WORKSPACE_FLOATING_PANELS_V38` | `ChatView-*.js` |
| `workspace-floating-tab-bar` | `T3_WORKSPACE_FLOATING_TAB_BAR_V20` | `RightPanelTabs-*.js` |
| `workspace-floating-preview-toolbar` | `T3_WORKSPACE_FLOATING_PREVIEW_TOOLBAR_V2` | `PreviewPanel-*.js` |
| `workspace-floating-preview-responsive` | `T3_WORKSPACE_FLOATING_PREVIEW_RESPONSIVE_V3` | `main-*.js` |
| `workspace-floating-mini-player` | `T3_WORKSPACE_FLOATING_MINI_PLAYER_V1` | `ThreadPreviewMiniPlayer-*.js` |
| `workspace-floating-preview-surface` | `T3_WORKSPACE_FLOATING_PREVIEW_SURFACE_V3` | `ServerBrowserSurface-*.js` |
| `workspace-floating-preview-store` | `T3_WORKSPACE_FLOATING_PREVIEW_STORE_V2` | `PierreEntryIcon-*.js` |

0.1.15 把迷你预览窗和内置浏览器画面从对话页拆成了独立 chunk，后两个子补丁按代码特征定位这两处。0.1.14 的合并布局走同一条代码路径，尚未用真实 0.1.14 安装包复测。

运行时：`lib/runtime/floating-panels-ui.mjs`、`lib/runtime/tab-bar-ui.mjs`。归属 Pack：`workspace` / 联动组 `FLOATING`。

## 2. 用户可见行为

### 2.1 标签页

- 标签栏右侧「+」为新建标签入口：点击打开启动台（空白工作区/新标签页），已在启动台时再次点击关闭。
- 标签可横向拖动排序；向下拖离标签栏松手即拆为浮窗。
- 标签右键/浮动按钮提供「浮动到小窗」「关闭」等操作；当前标签有浅底强调。
- 启动台：居中网址搜索框（回车直开浏览器）+ 单键快捷键磁贴（B 浏览器 / T 终端 / F 文件 / D Diff / M 设备 / S 侧栏对话 / P PR / L 关联项）。

### 2.2 浮窗

- 浮窗支持八方向缩放、边缘磁吸（18px 阈值）、多窗防重叠、拖回标签栏归位。
- 浮窗位置/尺寸记忆在 `localStorage`，窗口尺寸变化时自动夹回可视区域。
- 浮窗标题使用本工具自己的中英标签映射（文件/更改/终端/浏览器/设备/拉取请求/子代理/对话/侧边对话），不再把裸英文传给 gt-react 的 `useI18n`；中文界面下标题保持中文。
- 全屏主对话可转为可拖动浮窗，收起为状态胶囊（圆点颜色反映运行中/待确认/已完成）；点「主对话」临时铺满，切回不跳滚动条。
- `Alt+S` / `Option+S` 或右上角 `⇄` 一键左右互换，并记住习惯。

### 2.3 浏览器浮窗

- 默认停靠右下角，记忆相对位置与尺寸；13px 圆角裁切。
- 随小窗宽度自动切换响应式布局（`t3BrowserLayoutMode`）；浮窗内网页内容重排，不出现横向滚动条。
- 浮窗层级跟随所在浮窗 z-index，不被其他面板遮挡。

## 3. 实现结构

### 3.1 主补丁（ChatView，0.1.16 前名为 ThreadRouteView）

- 用 `anchor()` 模板匹配宿主 JSX 结构，捕获混淆名；`edit()` 做精确替换；`editFunctions()` 从右向左替换整函数，保持 token 位置有效。
- 关键改造：
  - 把 `T3panelProps` 传给 `T3WorkspacePanels`，在聊天列外挂 `T3FloatingDeck`。
  - 用 `T3WorkspacePanelShell` / `T3DockedSurface` / `T3ChatColumnShell` / `T3ChatToolbar` / `T3PanelToolbar` 替换原生壳层。
  - `T3ChatColumnShell` 带 `data-t3e-chat-heading`、`workState`，用于浮窗/胶囊的状态显示。
  - 终端分屏支持指定 surface id，并在保持关闭状态下切分。
  - 浏览器打开回调支持 `url` 参数（启动台直达）。
- **React Compiler 槽位**：所有新增 memo 值必须通过 `ctx.allocateMemoSlots()` 扩容并取槽位，禁止硬写 `cache[N]`。
- 预演布局：`T3SyncNativePreview` 在拖动/缩放/停靠后同步原生网页视图坐标，避免画面与外框分离；`t3e-preview-layout` 事件用于通知预览层重排。

### 3.2 标签栏补丁（RightPanelTabs）

- 替换「+」按钮为 `T3NewTabStripControl`，管理新标签打开/关闭状态。
- 替换启动台为 `T3ChatGptSurfaceLauncher`，保留宿主快捷键匹配、禁用原因、图标渲染。
- 标签拖拽：`T3TrackTabDrag` 判定是否拖出标签栏（`tabDroppedOutside`），拖出则创建浮窗，否则交还宿主排序。
- 右键菜单注入「浮动到小窗」项；标签内容注入 `enhancerTabControl`。
- 面板 wrapper 注入 `enhancerDividerSlot`，用于分隔条。

### 3.3 浏览器预览补丁

- **工具栏**：从 `PreviewPanel` 的 subheader 中移除旧的「浮动预览」按钮，统一到标签栏。
- **预览状态**：0.1.16 把内置浏览器画面的占用状态挪到 `ServerUpdateAction-*.js`（0.1.18 又移到 `PierreEntryIcon-*.js`），由 `workspace-floating-preview-store` 在该处注入 claim/release 处理。
- **响应式**：在预览 overlay 样式中注入 `responsive` 参数；`responsive` 时使用底部圆角 + `clip-path`，并让 `viewport` 使用 `T3ResponsiveViewport`（`{_tag:"fill"}`）。`t3BrowserLayoutMode(element, fitSourceContent)` 根据宽度/可用空间返回布局模式。

### 3.4 运行时纯函数

| 函数 | 职责 |
| --- | --- |
| `workspaceFloatFrame` / `workspaceSnapFrame` | 计算拖动后的浮窗 frame 与磁吸 |
| `defaultChatFloatFrame` / `chatPillFrame` / `defaultPreviewFloatFrame` | 默认停靠位置 |
| `serializePreviewFloatFrame` / `restorePreviewFloatFrame` | 持久化/恢复预览浮窗相对位置 |
| `placeSurfaceFloat` | 多窗防重叠的摆放 |
| `t3BrowserLayoutMode` | 浏览器浮窗布局模式判定 |
| `tabDroppedOutside` | 标签是否拖出标签栏 |
| `createFloatingPanelsRuntime` / `createTabBarRuntime` | 注入 React 组件与宿主依赖 |

## 4. 关键设计约束

- **槽位安全**：新增 memo 一律 `allocateMemoSlots`；禁止固定下标，新版 React Compiler 槽位必变。
- **坐标一致**：外框与原生网页视图必须使用同一组坐标；拖动、缩放、停靠后都要调用 `T3SyncNativePreview`。
- **浮窗层级**：浮窗 z-index 由 `T3FloatingDeck` 统一管理；浏览器预览取所在浮窗 z-index +1，不能压过弹窗/菜单。
- **持久化容错**：`localStorage` 读写必须 try/catch；损坏记录回退默认位置。
- **不抢宿主手势**：只有向下拖出标签栏才接管；横向拖动仍交给宿主排序。

## 5. 升级锚点

- 主补丁：`THREAD_ROUTE` 指纹 + `data-chat-column-maximized-away`、`data-chat-column`、`data-slot="sheet-viewport"`、`layoutControls`、`onAddBrowser`。
- 标签栏：`RightPanelTabs-*.js`，指纹（`Add panel surface`、`open-in-main-view`、`data-workspace-focus-key`、`Open a surface`）。
- 浏览器：`PreviewPanel` 指纹（`Close floating preview`、`Float preview over chat`、`data-surface-subheader`）。
- 响应式：`main-*.js` 中的 `previewOverlayStyle`。
- 预览状态：`PierreEntryIcon-*.js` 中含 `fittedSourceContent` / `presentContent` / `activityByTabId` 的 store。
- 新版若把 sheet viewport/portal 结构改掉，`editPreviewPresentation` 必须同时支持旧/新模板。
- 0.1.17：壳组件新增 `threadRef`，布局层不再传 `previewSessions` / `desktopByTabId` / `previewRuntimeTabId`（壳属性按三种形态匹配，运行时只在有值时透传）；内置浏览器「打开」回调可内联在 `.then(...)` 里，用括号配对定位后包装命名或内联两种处理函数。
- 0.1.18：面板内容组件多了可选的 `surfaces`；浮层列表按任意长度匹配；关闭面板的回调改为传入当前标签，预览标签传 `null`。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 5～8、10 `verifyExternalFloatingRuntime` | 浮窗坐标与磁吸计算、标签拖出判定、工具栏与互换按钮、面板外壳属性透传、启动台地址交接 |
| `tests/e2e-real.cjs` | 点击按钮完成主侧互换、最大化、对话浮窗收起与恢复、窄窗；文件标签浮动、拖动、右下缩放、左侧磁吸和重新停靠 |

实际窗口待验：从标签栏向下拖出和拖回、同时打开多个可交互浮窗，以及原生浏览器的定位与响应式排版。

## 7. 边界与风险

- 浮窗依赖 `createPortal` 与原生预览桥；在非 Electron 环境（纯浏览器测试）要使用降级路径。
- `localStorage` 键名是内部实现细节，升级时如需迁移必须保留旧键读取。
- 多补丁共同修改 `ChatView` / `main-*.js` / `RightPanelTabs`，调整注入顺序会破坏锚点，必须整体联测。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| C24 | 对话右上 → 项目卡的分支统计 | 核对 `Changes vs main` 的分支基准和增删合计；进入差异后保持对应的 Git 范围 | 宿主入口保留；隔离会话看到了基准与合计，跳转待验 |
| D01 | 打开右栏 / 标签栏 `+` | 空白工作区显示启动台；可打开与关闭新标签 | E2E；0.1.16 实机（浅色）打开过启动台和 `+ 添加面板` |
| D02 | 启动台 → `F` / 文件卡 | 可按单键或点磁贴，实际打开文件标签 | E2E |
| D03 | 启动台 → `B` / `T` / `D` / `M` | 浏览器、终端、Diff、设备入口分别打开对应面板 | 自动入口；各宿主面板待验 |
| D04 | 启动台 → `S` / `P` / `L` | 侧边对话、PR、关联项；前置状态满足后才能打开 | 自动入口；真实数据待验 |
| D05 | 启动台 → 地址框 | 域名、完整网址、搜索词分别交给浏览器；Esc 和清空有效 | 自动地址交接；历史隔离验证输入入口 |
| D06 | 启动台 → 更多选项 | 选择浏览器配置文件；保留原 profile；验证缺少配置文件时 | 历史隔离有菜单和入口；真实 profile 待验 |
| D07 | 标签栏 → 横向拖动 | 重排、`+` 保持末位、拖完选中项正确 | 自动；真实多标签拖动待验 |
| D08 | 标签栏 → 浮动按钮 | 将标签拆成浮窗，保留打开的文件；重新停靠回原工作区 | E2E |
| D09 | 标签栏 → 向下拖出 / 拖回 | 下拖触发浮窗；横向移动不触发；拖回停靠区归位 | 自动手势判定；完整指针路径待验 |
| D10 | 浮窗标题栏 → 拖动 | 标题拖动改变两轴坐标，内容仍可操作 | E2E 文件浮窗 |
| D11 | 浮窗边角 → 缩放 | 八方向手柄、最小尺寸、边缘夹紧 | E2E 右下角；其他方向和边界自动 |
| D12 | 浮窗拖到边缘 | 进入 18px 磁吸范围后，贴到距离工作区边沿 8px 的位置 | E2E 左边；其余边缘自动 |
| D13 | 同时打开多个浮窗 | 避免初始重叠；点击置顶；关闭后剩余面板可用 | 自动；同时多个实际面板待验 |
| D14 | 浏览器浮窗关闭后重开 | 恢复记忆的尺寸和相对锚点；缩小窗口时将浮窗夹回可见区域 | 自动；跨线程和重启待验 |
| D15 | 浏览器标签 → 浮窗 | 默认右下、圆角裁切、实时响应式、层级和导航同步 | 自动尺寸与布局；原生预览待验 |
| D16 | 右栏 → 最大化 | 主对话切到可操作浮窗；退出最大化可还原 | 最大化 E2E；复杂状态回退待验 |
| D17 | 主对话浮窗 → 胶囊 | 收起、展开、临时铺满；运行/待确认/完成状态不同 | 收起与展开 E2E；所有状态和保持滚动待验 |
| D18 | 工具栏 `⇄` / `Alt+S` | 主对话和工作区换边、标题按钮留出系统区域 | 点击与布局 E2E；0.1.16 实机（浅色）按过 `Alt+S` 互换并复原；重启记忆待验 |
| D19 | 标签右键菜单 | 浮动、打开到主视图、关闭；检查动作针对右键点中的标签 | 自动注入入口；实际右键菜单待验 |
| D20 | 浮窗标题栏 → 关闭 | 关闭浮动标签，核对标签列表和其他窗口归属 | 自动；真实多浮窗关闭待验 |
| D21 | 工作区 → 终端分屏 | 已打开的终端可分屏，保留原终端；从关闭状态打开指定终端 | 自动检查宿主回调；进程和输入待验 |
| D22 | 浏览器卡片 → 配置文件小按钮 | 有多个配置文件时直接打开指定 profile；只有一个配置文件时使用默认入口 | 自动与历史菜单入口；实际 profile 隔离待验 |
| D23 | 启动台 → 更多选项 | 依赖设备或 PR 数据的选项显示禁用原因；键盘焦点在输入框时允许输入这些字母 | 自动入口；带不可用动作的场景待验 |
| D24 | 对话工具栏 → 会话信息与详情 | 打开并收回项目卡、会话详情和工作区；换边后控制按钮仍可见、可点 | 自动保留按钮；工作区切换 E2E，详情卡操作待验 |
| D25 | 工作区 → 拖动分隔条 | 拖动改变停靠面板宽度；换边后可从正确一侧拖动；触屏命中区更宽 | 自动检查布局；鼠标与触屏拖动待验 |

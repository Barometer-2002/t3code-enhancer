# 模块：工作区浮窗与标签页（floating-panels）

> [模块索引](README.md) · [功能详解 §6](../FEATURES.md#6-工作区启动台多浮窗与左右互换)

## 1. 定位

把 T3 Code 的右侧工作区升级为可自由组织的浮窗系统：标签向下拖出浮窗、八方向缩放、边缘磁吸、多窗防重叠、拖回归位；全屏主对话可转浮窗/胶囊；主侧可一键互换；浏览器浮窗随宽度响应式排版。

本模块包含 6 个原子补丁：

| 补丁 | Marker | 目标 |
| --- | --- | --- |
| `workspace-floating-panels` | `T3_WORKSPACE_FLOATING_PANELS_V35` | `ThreadRouteView-*.js` |
| `workspace-floating-tab-bar` | `T3_WORKSPACE_FLOATING_TAB_BAR_V20` | `PanelLayoutControls-*.js`（0.1.15 为 `rightPanelShortcuts-*.js`） |
| `workspace-floating-preview-toolbar` | `T3_WORKSPACE_FLOATING_PREVIEW_TOOLBAR_V2` | `PreviewPanel-*.js` |
| `workspace-floating-preview-responsive` | `T3_WORKSPACE_FLOATING_PREVIEW_RESPONSIVE_V2` | `main-*.js` |
| `workspace-floating-mini-player` | `T3_WORKSPACE_FLOATING_MINI_PLAYER_V1` | `ThreadPreviewMiniPlayer-*.js`（0.1.14 为 `ThreadRouteView-*.js`） |
| `workspace-floating-preview-surface` | `T3_WORKSPACE_FLOATING_PREVIEW_SURFACE_V1` | `ServerBrowserSurface-*.js`（0.1.14 为 `ThreadRouteView-*.js`） |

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

### 3.1 主补丁（ThreadRouteView）

- 用 `anchor()` 模板匹配宿主 JSX 结构，捕获混淆名；`edit()` 做精确替换；`editFunctions()` 从右向左替换整函数，保持 token 位置有效。
- 关键改造：
  - 把 `T3panelProps` 传给 `T3WorkspacePanels`，在聊天列外挂 `T3FloatingDeck`。
  - 用 `T3WorkspacePanelShell` / `T3DockedSurface` / `T3ChatColumnShell` / `T3ChatToolbar` / `T3PanelToolbar` 替换原生壳层。
  - `T3ChatColumnShell` 带 `data-t3e-chat-heading`、`workState`，用于浮窗/胶囊的状态显示。
  - 终端分屏支持指定 surface id，并在保持关闭状态下切分。
  - 浏览器打开回调支持 `url` 参数（启动台直达）。
- **React Compiler 槽位**：所有新增 memo 值必须通过 `ctx.allocateMemoSlots()` 扩容并取槽位，禁止硬写 `cache[N]`。
- 预演布局：`T3SyncNativePreview` 在拖动/缩放/停靠后同步原生网页视图坐标，避免画面与外框分离；`t3e-preview-layout` 事件用于通知预览层重排。

### 3.2 标签栏补丁（PanelLayoutControls）

- 替换「+」按钮为 `T3NewTabStripControl`，管理新标签打开/关闭状态。
- 替换启动台为 `T3ChatGptSurfaceLauncher`，保留宿主快捷键匹配、禁用原因、图标渲染。
- 标签拖拽：`T3TrackTabDrag` 判定是否拖出标签栏（`tabDroppedOutside`），拖出则创建浮窗，否则交还宿主排序。
- 右键菜单注入「浮动到小窗」项；标签内容注入 `enhancerTabControl`。
- 面板 wrapper 注入 `enhancerDividerSlot`，用于分隔条。

### 3.3 浏览器预览补丁

- **工具栏**：从 `PreviewPanel` 的 subheader 中移除旧的「浮动预览」按钮，统一到标签栏。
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
- 标签栏：`PanelLayoutControls` 指纹（`Add panel surface`、`open-in-main-view`、`data-workspace-focus-key`、`Open a surface`）。
- 浏览器：`PreviewPanel` 指纹（`Close floating preview`、`Float preview over chat`、`data-surface-subheader`）。
- 响应式：`main-*.js` 中的 viewport store、`fitSourceContent`、`previewOverlayStyle`。
- 新版若把 sheet viewport/portal 结构改掉，`editPreviewPresentation` 必须同时支持旧/新模板。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 5 `verifyExternalFloatingRuntime` | 浮窗坐标与磁吸计算、标签拖出判定、工具栏与互换按钮、面板外壳属性透传、启动台地址交接 |
| `tests/e2e-real.cjs` | 点击按钮完成主侧互换、最大化、对话浮窗收起与恢复、窄窗；文件标签浮动、拖动、右下缩放、左侧磁吸和重新停靠 |

实际窗口待验：从标签栏向下拖出和拖回、同时打开多个可交互浮窗，以及原生浏览器的定位与响应式排版。

## 7. 边界与风险

- 浮窗依赖 `createPortal` 与原生预览桥；在非 Electron 环境（纯浏览器测试）要使用降级路径。
- `localStorage` 键名是内部实现细节，升级时如需迁移必须保留旧键读取。
- 多补丁共同修改 `ThreadRouteView` / `main-*.js` / `PanelLayoutControls`，调整注入顺序会破坏锚点，必须整体联测。

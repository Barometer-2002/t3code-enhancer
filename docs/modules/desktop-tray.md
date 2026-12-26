# 模块：桌面系统托盘（desktop-tray）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

把 T3 Code 关闭主窗口的行为改为“隐藏到系统托盘”，让长任务、终端、本地服务继续运行；通过托盘菜单随时唤回、切换关闭行为或彻底退出。

- 补丁：`lib/patches/desktop-tray.cjs`（Marker `T3_DESKTOP_TRAY_V5`）
- 目标：`apps/desktop/dist-electron/main.cjs`（`DESKTOP_MAIN` 语义指纹）
- 归属 Pack：`workspace`（可用 `--no-desktop-tray` 单项排除）

## 2. 用户可见行为

- 点窗口右上角 `×`：默认隐藏到托盘，进程不退出；任务继续运行。
- 托盘左键单击（Windows/Linux）：还原并置顶主窗口；macOS 单击弹出/隐藏由系统菜单栏行为决定。
- 托盘右键菜单（中/繁/英自适应）：
  - 打开主窗口
  - 隐藏到托盘
  - ☑ 关闭窗口时最小化到托盘（持久化到 `enhancer-tray.json`）
  - 设置...
  - 退出 T3 Code（彻底结束进程并清理托盘图标）
- macOS 全屏时关闭：先退出全屏，再隐藏，避免留下黑屏桌面。
- 托盘图标尺寸：Windows 用 `.ico`，Linux >32px 时缩放到 22×22，macOS 缩放到 18×18。
- 自动更新/退出流程会先销毁托盘，避免残留图标。

## 3. 实现结构

### 3.1 注入点（Electron 主进程）

1. `backendReadyRef` 之后注入 `t3InitialIconPaths` / `t3MainWindowRef`。
2. `rendererHistory.register(...)` 前记录主窗口引用。
3. 主窗口 `close` 事件：若 `t3ShouldHideToTrayOnClose(window)` 为真，`event.preventDefault()` 并隐藏；同时监听 `show/hide/minimize/restore` 刷新托盘菜单。
4. `closed` 事件：清空主窗口引用并刷新菜单。
5. `DesktopWindow.of({...})` 前注册 `t3RegisterTrayHooks({...})`，提供 `getMainWindow` / `flushBounds` / `showMainWindow` / `openSettings` / `quitApp`。
6. `setApplicationMenu` 后调用 `t3EnsureTray()`。
7. `before-quit`、`onBeforeQuitForUpdate`、`state.quitting` 关闭流程、`stopAllPoolInstances` 前均先 `t3BeginTrayQuit()` + `t3DisposeTray()`。

### 3.2 运行时帮助函数（注入到 main.cjs 尾部）

| 函数 | 职责 |
| --- | --- |
| `t3TraySettingsPath` / `t3ReadCloseToTray` / `t3WriteCloseToTray` | 读写 `enhancer-tray.json`（默认 `closeToTray:true`） |
| `t3TrayLocaleTag` / `t3TrayLabels` | 中/繁/英菜单文案 |
| `t3ResolveTrayImage` | 按平台选择 `.ico`/`.png` 并缩放 |
| `t3HasLiveTray` / `t3EnsureTray` / `t3DisposeTray` | 托盘生命周期 |
| `t3ShouldHideToTrayOnClose` | 退出中/关闭开关/托盘存活三条件 |
| `t3HideWindowToTray` | 处理 macOS 全屏后隐藏 |
| `t3BuildTrayMenuTemplate` / `t3RefreshTrayMenu` | 菜单构建与刷新 |

### 3.3 macOS 独立数据目录

`macos.cjs` 的 `macos-user-data` 补丁另在 `main.cjs` 注入独立 `userData` 目录（`t3code-enhancer-profile/electron`），让增强版 `.app` 与官方版并存。它与托盘模块同属桌面主进程补丁，安装顺序为：`no-telemetry-desktop` → `desktop-tray` → `macos-user-data`。

## 4. 关键设计约束

- **幂等**：托盘创建用 `t3HasLiveTray()` 防重复；网络拦截用 `Symbol.for(...)` 防重复注入。
- **可退出**：任何关闭路径（菜单退出、更新退出、系统退出）都必须先 `t3BeginTrayQuit()`，否则 `close` 会被再次拦截，导致无法退出。
- **不阻塞关闭**：`close` 事件里只做 `preventDefault` + `hide`，不执行异步长任务；窗口关闭事件内边界持久化走 `flushBoundsPersist`，托盘菜单隐藏回调（位于外层 `DesktopWindow` 作用域）走外层 `flushMainWindowBounds`。
- **失败降级**：托盘创建失败（图标缺失/权限）设置 `T3TrayState.failed`，之后不再重试，窗口恢复为直接关闭。
- **平台差异**：macOS 全屏必须先 `setFullScreen(false)` 并等待 `leave-full-screen`；Linux 图标需要缩放。

## 5. 升级锚点

- 目标：`DESKTOP_MAIN` 语义指纹（`apps/desktop/dist-electron/main.cjs`）。
- 关键锚点：`backendReadyRef`、`rendererHistory.register`、`window.on("close")`、`window.on("closed")`、`DesktopWindow.of({ createMain:`、`setApplicationMenu`、`before-quit`、`onBeforeQuitForUpdate`、`state.quitting`、`stopAllPoolInstances`。
- 新版若把窗口生命周期迁移到新的 helper/Effect 层，必须更新锚点并保留“所有退出路径都销毁托盘”的不变量。
- 0.1.17：i18n 条件存储 `getWritableConditionStore` 改名为 `getConditionStore`（两种都识别，都没有才回落默认语言）；托盘关闭路径的退出锚点接受 `const shutdown = requestDesktopShutdownAndWait();` 与旧的 `yield*` 两种写法。
- 0.1.18：官方在 Labs 里加入「Keep running in tray」。增强器沿用官方的关闭流程（系统注销、Linux 托盘检查），托盘图标始终只有增强器这一个，增强器托盘建不起来时才交还给官方。官方开关的值真的变化时同步到「关闭窗口时最小化到托盘」；保存其他设置不会覆盖托盘菜单里的选择。锚点：`shouldHideOnClose`、`desktopState.closeToTray`、`applyEnabled`、`keepRunningInTray`、`desktop.tray.configure`。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 15 `verifyDesktopTray` | 关闭隐藏、托盘还原、开关持久化、退出清理 |
| Suite 15.5 | 与去遥测桌面补丁共存、`"use strict"` 位置、幂等 |
| Suite 4 | Marker、targetSpec、构建产物 |
| Suite 18 | Windows 双档事务回滚时桌面补丁的完整性 |

## 7. 边界与风险

- 托盘依赖 Electron `Tray`/`nativeImage`；无桌面环境（headless Linux）会失败并降级。
- 托盘菜单文案只覆盖中/繁/英；其他语言回退英文，不硬编码更多语言。
- 若用户取消“关闭时最小化到托盘”，`×` 必须恢复原生退出行为；不能因为托盘存在就始终拦截。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| E01 | 桌面主窗口 `×` | 隐藏到托盘，后台任务继续；还原窗口位置与大小 | 自动模拟；系统托盘实机待验 |
| E02 | 托盘点击与菜单 | 打开、隐藏、设置、彻底退出；检查退出后图标清理 | 自动模拟；0.1.16 Windows 实机点过菜单的隐藏与打开；设置、退出与图标清理、其他平台待验 |
| E03 | 托盘关闭策略 | 关闭隐藏开关持久化；取消后 `×` 恢复直接退出 | 自动模拟；重启及原生全屏待验 |
| E15 | 托盘 → 自动更新和系统退出 | 更新和退出会销毁托盘；托盘初始化失败时可直接关窗 | 自动模拟；系统实机待验 |

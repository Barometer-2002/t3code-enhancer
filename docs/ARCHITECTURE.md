# t3code-enhancer 架构蓝图与核心流程设计

> [项目首页](../README.md) · [设计规范](modules/theme.md#设计规范) · [维护与升级](MAINTAINER_WORKFLOW.md) · [开发约束](../AGENTS.md)

## 产品边界与功能包

`t3code-enhancer` 是 T3 Code 桌面客户端的**本地增强层**，通过三种手段生效：

1. **外观主题**（`themes/chatgpt-app.json`）：纯 JSON 主题 + CSS，只改视觉，不改客户端代码，可热切换。
2. **本地 ASAR 静态重打包**：把补丁注入 T3 Code 的前端 chunk / Electron 主进程，实现去遥测、托盘、输入框、时间线、工作区浮窗等功能。
3. **外置零混淆运行时**（`lib/runtime/*.mjs`）：复杂交互源码独立存放，构建时按内容哈希写入 ASAR，便于审计与跨版本维护。

产品由 **5 个功能模块（PACKS）** 组成，共 **22 个通用补丁**，另有 1 个 macOS 独立模式专用补丁。

| Pack | 名称 | 原子补丁 | 外置运行时 |
| --- | --- | --- | --- |
| `theme` | ChatGPT 外观主题 | 无（主题 JSON） | — |
| `privacy` | 隐私与去遥测 | 5 个（服务端核心/Relay/Client/设置 UI/桌面主进程） | — |
| `composer` | 输出框与额度圈 | `usage-rings`、`usage-by-account` | `usage-rings-ui.mjs`、`usage-by-account-ui.mjs` |
| `chat` | 聊天分级与 Diff | 6 个（时间线 2、Diff 3、文件栏 1） | `timeline-ui.mjs`、`inline-diff-ui.mjs`、`files-explorer-ui.mjs` |
| `workspace` | 整体界面与小窗交互 | 9 个（侧栏和对话布局 2、浮窗 6、托盘 1） | `floating-panels-ui.mjs`、`tab-bar-ui.mjs` |

预设见[安装方案](../README.md#选择安装方案)，联动禁用规则见[命令行选项](../README.md#命令行选项)。各模块行为、锚点和验收记录见[模块索引](../README.md#模块文档)。

### 硬边界

- 本地增强层保持宿主的 Agent 执行引擎、模型通信协议、会话与工作区数据结构及项目源码原样。安装保存同版本原版备份，支持逐字节还原。
- 不实现 T3 Code 本身没有的 AI 能力、模型路由或会话管理。
- 不修改 `~/.t3` 下的会话内容、项目文件、凭据文件。
- 不提供云端同步、账号体系或远程控制。
- 运行时仅使用 Node.js 内置模块和本地资源。
- 不自动合并社区 PR、不自动发版、不覆写已发布 tag。

## 1. 系统分层与依赖拓扑（Repo Map）

全项目采用 **零外部依赖** 纯 Node.js（`>= 20`）CommonJS 架构，唯独外置前端运行时采用零 `import` 的 ESM（`lib/runtime/*.mjs`）。依赖关系严格单向向下，无循环依赖：

```mermaid
flowchart TD
    Entry["入口壳层: install.cmd / repair.cmd / status.cmd / uninstall.cmd / install.sh"]
    CLI["统一路由与事务层: cli.cjs / linux.cjs / macos.cjs"]
    State["状态与方案层: lib/packs.cjs / lib/install-state.cjs / lib/version.cjs"]
    Theme["主题托管层: lib/theme-manager.cjs + themes/chatgpt-app.json"]
    Engine["补丁构建与校验引擎: lib/engine.cjs"]
    AST["语义定位与 AST 门禁: lib/resolver.cjs + lib/js-ast.cjs + lib/runtime-loader.cjs"]
    ASAR["归档读写层: lib/asar.cjs"]
    Patches["22 个通用补丁和 1 个 macOS 独立模式补丁"]
    Runtime["7 个外置零混淆 ESM 运行时: lib/runtime/*.mjs"]

    Entry --> CLI
    CLI --> State
    CLI --> Theme
    CLI --> Engine
    Engine --> AST
    Engine --> ASAR
    Engine --> Patches
    Patches --> AST
    Patches --> Runtime
```

### 核心文件职责速查

| 文件 | 职责与核心导出 |
| --- | --- |
| `cli.cjs` | 统一跨平台入口：`parseCliArgs`、Linux/macOS 自动委派（`shouldDelegateToLinux`/`shouldDelegateToMacos`）、Windows 双档事务（`runAsarTransaction`）、`cmdInstall`/`cmdRepair`/`cmdUninstall`/`cmdStatus`/`cmdBuild` |
| `linux.cjs` | Linux AppImage 首次校验解压（`APPIMAGE_HASH`）、独立/共享配置目录、`launch.sh` 生成、原地升级与回滚 |
| `macos.cjs` | macOS 独立 `.app` 副本复制、`macos-user-data` 附加补丁、`Info.plist`/`ElectronAsarIntegrity` 更新、ad-hoc 重签名 |
| `lib/engine.cjs` | 补丁总注册表（`ALL_PATCHES`、`PATCH_RUNTIME_NAMES`）、归档探测（`inspectArchive`）、基线核对（`resolvePristineBaseline`）、核心构建与门禁（`buildPatchedArchive`）、无参修复方案反推（`inferRepairPlanOptions`） |
| `lib/resolver.cjs` | 跨版本 chunk 语义发现（`findEntryBySpec`/`findPatchTarget`）、补丁上下文（`createPatchContext`：`resolveImportedAlias`/`ensureChunkImport`/`resolveReactBindings`/`addRuntimeAsset`/`allocateMemoSlots`）、静态作用域门禁（`verifyInjectedScope`） |
| `lib/js-ast.cjs` | 零依赖 ES2022 词法/结构分析器：`tokenize`、`parseImports`/`parseExports`、`findUniqueFunction`/`findEnclosingFunction`、`findStatementEndWithTokens`/`findMatchingChar`、`allocateMemoSlots`、`findUndeclaredIdentifiers` |
| `lib/runtime-loader.cjs` | 外置运行时加载器：`mountRuntime`（真实 ASAR 写哈希资产 + 顶部 `import`；单测自动内联）、`loadRuntimeExports`（Node VM 直接复用纯函数） |
| `lib/asar.cjs` | ASAR 二进制解包/重打包与完整性维护：`readAsar`、`readVerifiedEntry`、`writePatchedAsar`（重算偏移与 4MB 分块 SHA-256）、`validateScriptSyntax`（`node --check`）、`writeVerifiedAsarCopy` |
| `lib/packs.cjs` | 5 大模块（`PACKS`）、5 档预设（`PRESETS`）、联动禁用组（`PATCH_GROUPS`）、安装方案解析（`resolveInstallPlan`）与交互菜单 |
| `lib/install-state.cjs` | 目录级维护锁（`withInstallDirectoryLock`）、原子目录替换与回滚（`replaceStagedInstall`、`recoverPreviousInstall`） |
| `lib/theme-manager.cjs` | 主题 3 层裁剪（`extractOfficialTheme`）、SHA-256 托管所有权识别（`KNOWN_HISTORICAL_THEME_HASHES` + `.t3code-enhancer-theme-state`）、双阶段主题事务（`prepareThemeTransaction`） |
| `lib/version.cjs` | SemVer 2.0.0 单一真相源（读取 `package.json`），严格隔离工具版本与 `T3_BASELINE_VERSION`（`0.1.17`，当前基线） |
| `lib/patchsets/` | 按 T3 Code 版本冻结的补丁集：`<版本>/` 下是该版本发布时的补丁、配套 ESM 运行时与锚点解析层（由 `scripts/freeze-patchset.cjs` 原样取自发布提交，`MANIFEST.json` 记录哈希，`preflight` 校验）。`index.cjs` 提供版本精确匹配与选择映射；引擎读到归档版本命中某个冻结集就换用它（补丁、运行时目录、哈希都随之切换），未命中则用 `lib/patches` 并沿用跨版本自动适配 |

---

## 2. 22+1 原子补丁 × 目标文件 × 外置运行时全景映射表

按 `ALL_PATCHES` 注册及同文件叠加执行顺序排列：

| # | Patch ID | 所属 Pack | 联动组 | 目标宿主文件（`preferredRegex` / 路径） | 当前 Marker | 外置运行时（`lib/runtime/*.mjs`） |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `no-telemetry` | `privacy` | `PRIVACY` | `apps/server/dist/runtimeLayer-*.mjs` | `T3_NO_TELEMETRY_V2` | — |
| 2 | `no-telemetry-relay` | `privacy` | `PRIVACY` | `apps/server/dist/WorkflowStore-*.mjs` | `T3_NO_TELEMETRY_RELAY_V2` | — |
| 3 | `no-telemetry-client` | `privacy` | `PRIVACY` | `apps/server/dist/client/assets/utils-*.js` | `T3_NO_TELEMETRY_CLIENT_V1` | — |
| 4 | `no-telemetry-ui` | `privacy` | `PRIVACY` | `apps/server/dist/client/assets/SettingsPanels-*.js` | `T3_NO_TELEMETRY_UI_V3` | — |
| 5 | `no-telemetry-desktop` | `privacy` | `PRIVACY` | `apps/desktop/dist-electron/main.cjs` | `T3_NO_TELEMETRY_DESKTOP_V2` | — |
| 6 | `timeline-collapse` | `chat` | `TIMELINE` | `apps/server/dist/client/assets/ReadOnlyThreadTimeline-*.js` | `T3_TIMELINE_CASCADE_V13` | `timeline-ui.mjs`（折叠与整轮改动卡） |
| 7 | `timeline-collapse-summary` | `chat` | `TIMELINE` | `apps/server/dist/client/assets/session-logic-*.js` | `T3_TIMELINE_SUMMARY_V5` | — |
| 8 | `inline-file-diff` | `chat` | `DIFF` | `apps/server/dist/client/assets/ReadOnlyThreadTimeline-*.js` | `T3_INLINE_FILE_DIFF_V16` | `inline-diff-ui.mjs` |
| 9 | `inline-file-diff-side-reveal` | `chat` | `DIFF` | `apps/server/dist/client/assets/DiffPanel-*.js` | `T3_INLINE_FILE_DIFF_SIDE_REVEAL_V8` | — |
| 10 | `usage-rings` | `composer` | — | `apps/server/dist/client/assets/ChatView-*.js` | `T3_USAGE_RINGS_V46` | `usage-rings-ui.mjs` |
| 11 | `sidebar-new-chat` | `workspace` | — | `apps/server/dist/client/assets/main-*.js` | `T3_SIDEBAR_NEW_CHAT_V9` | — |
| 12 | `new-chat-layout` | `workspace` | — | `apps/server/dist/client/assets/ChatView-*.js` | `T3_NEW_CHAT_LAYOUT_V16` | — |
| 13 | `files-changes-explorer` | `chat` | — | `apps/server/dist/client/assets/FilePreviewPanel-*.js` | `T3_FILES_CHANGES_EXPLORER_V20` | `files-explorer-ui.mjs` |
| 14 | `workspace-floating-panels` | `workspace` | `FLOATING` | `apps/server/dist/client/assets/ChatView-*.js` | `T3_WORKSPACE_FLOATING_PANELS_V37` | `floating-panels-ui.mjs` |
| 15 | `workspace-floating-tab-bar` | `workspace` | `FLOATING` | `apps/server/dist/client/assets/RightPanelTabs-*.js` | `T3_WORKSPACE_FLOATING_TAB_BAR_V20` | `tab-bar-ui.mjs` |
| 16 | `workspace-floating-preview-toolbar` | `workspace` | `FLOATING` | `apps/server/dist/client/assets/PreviewPanel-*.js` | `T3_WORKSPACE_FLOATING_PREVIEW_TOOLBAR_V2` | — |
| 17 | `workspace-floating-preview-responsive` | `workspace` | `FLOATING` | `apps/server/dist/client/assets/main-*.js` | `T3_WORKSPACE_FLOATING_PREVIEW_RESPONSIVE_V3` | — |
| 18 | `workspace-floating-mini-player` | `workspace` | `FLOATING` | `apps/server/dist/client/assets/ThreadPreviewMiniPlayer-*.js` | `T3_WORKSPACE_FLOATING_MINI_PLAYER_V1` | — |
| 19 | `workspace-floating-preview-surface` | `workspace` | `FLOATING` | `apps/server/dist/client/assets/ServerBrowserSurface-*.js` | `T3_WORKSPACE_FLOATING_PREVIEW_SURFACE_V2` | `floating-panels-ui.mjs` |
| 20 | `workspace-floating-preview-store` | `workspace` | `FLOATING` | `apps/server/dist/client/assets/ServerUpdateAction-*.js` | `T3_WORKSPACE_FLOATING_PREVIEW_STORE_V1` | — |
| 21 | `desktop-tray` | `workspace` | — | `apps/desktop/dist-electron/main.cjs` | `T3_DESKTOP_TRAY_V4` | — |
| 22 | `usage-by-account` | `composer` | — | `apps/server/dist/client/assets/usagePagePreferences-*.js` | `T3_USAGE_BY_ACCOUNT_V2` | `usage-by-account-ui.mjs` |
| 23 | `macos-user-data` | macOS 独立模式 | — | `apps/desktop/dist-electron/main.cjs` | `"t3code-enhancer-profile/electron"` | — |

### 同文件多补丁叠加顺序（极其关键）

修改下列 4 个共享宿主文件时，前序补丁的输出就是后序补丁的输入：

1. **`ReadOnlyThreadTimeline-*.js`**：`timeline-collapse` → `inline-file-diff`
2. **`ChatView-*.js`**：`usage-rings` → `new-chat-layout`（按 `ctx.isEnabled("usage-rings")` 决定是否保留右侧权限入口）→ `workspace-floating-panels`
3. **`main-*.js`**：`sidebar-new-chat` → `workspace-floating-preview-responsive`
4. **`apps/desktop/dist-electron/main.cjs`**：`no-telemetry-desktop` → `desktop-tray` → `macos-user-data`（仅 macOS 独立配置）

---

## 3. 四条核心执行流程

### 3.1 流程 A：跨平台 CLI 路由与原子安装事务

```mermaid
flowchart LR
    Start["cli.cjs main()"] --> Parse["parseCliArgs()"]
    Parse --> Route{"平台自动委派?"}
    Route -->|"Linux AppImage / 已托管目录"| Linux["linux.cjs (独立目录 + launch.sh)"]
    Route -->|"macOS .app / 已托管副本"| Mac["macos.cjs (独立副本 + plutil + codesign)"]
    Route -->|"Windows 双档 / 显式 --asar"| Win["cli.cjs cmdInstall / cmdRepair"]

    Win --> Plan["resolveInstallPlan()"]
    Plan --> ThemePrep["prepareThemeTransaction() (写暂存不提交)"]
    ThemePrep --> Lock["runAsarTransaction() 获取 .t3code-enhancer-asar.lock"]
    Lock --> Stage["逐档 assertClosed + resolvePristineBaseline + buildPatchedArchive 到 .tmp"]
    Stage --> Snap["原 ASAR 复制 .rollback 快照"]
    Snap --> Rename["逐档 rename(.tmp -> target)"]
    Rename --> Commit["afterCommit: themeTx.commit()"]
    Commit -->|"任一步失败"| Rollback["themeTx.rollback() + 逆序 rename(.rollback -> target)"]
    Commit -->|"全部成功"| Clean["清理 .tmp/.rollback 并释放锁目录"]
```

- **事务关键设计**：
  - 主题在 ASAR 替换**前**完成校验与暂存（`prepareThemeTransaction`），遇到 `settings.json` 目录占位（`EISDIR`/`ENOTDIR`）会在碰任何 ASAR 前直接中止；若提交阶段失败则触发 `onRollback` + 逆序恢复所有已替换的 ASAR。
  - Windows 无 `--asar` 时，`getArchiveTargetPaths()` 自动成对定位 `server.asar` 与同目录 `app.asar`，在**同一把维护锁**与**同一事务**内提交或回滚。
  - Linux / macOS 独立副本模式改用目录级替换（`lib/install-state.cjs` 的 `replaceStagedInstall`），先把旧目录移至 `.t3code-enhancer-previous` 槽位，再原子切入新目录，失败时自动恢复。

### 3.2 流程 B：ASAR 补丁构建与四道 fail-closed 门禁

```mermaid
flowchart TD
    Base["纯净原版 ASAR (无增强标记)"] --> Filter["applicablePatchesForArchive() 按归档内容过滤"]
    Filter --> Locate["locatePatches() -> findPatchTarget() (优先 preferredRegex, 失败全扫描 targetSpec)"]
    Locate --> Group["按目标 entry.key 分组, 保持 ALL_PATCHES 顺序"]
    Group --> Step["runPatchStep(): createPatchContext + patch.apply() + 前置 injectedImports"]
    Step --> RT["mountRuntime(): 写入 t3e-<name>-<sha8>.js 并登记 bridge"]
    RT --> Gate1["门禁 1: verifyInjectedScope() 静态 AST 自由变量校验"]
    Gate1 --> Gate2["门禁 2: validateScriptSyntax() node --check 校验宿主与所有外置资产"]
    Gate2 --> Gate3["门禁 3: ESM 链接闭环校验 (基于最终替换产物集合 + 递归 export *)"]
    Gate3 --> Meta["写入根文件 t3e-build-meta.json (版本/层级/模块/序列化 plan)"]
    Meta --> Pack["writePatchedAsar(): 重算偏移 + 4MB 分块 SHA-256 + 未改字节逐字节校验"]
```

- **为什么门禁 3 要基于“最终替换产物集合”**：如果同一批次中补丁 A 导入了补丁 B 新增的导出（或补丁 B 删掉了原导出），仅看旧基线会漏报/误报；`buildPatchedArchive()` 通过 `getModuleTextForKey()` 按 `assets -> replacementMap -> baselineAsar` 优先级统一解析，递归追踪 `export * from "./..."` 并校验 `default` 导入。

### 3.3 流程 C：两级兼容探测与无参 `repair` 方案恢复

```mermaid
flowchart LR
    Scan["inspectArchive()"] --> CheckMarker{"含当前 MARKER?"}
    CheckMarker -->|"是"| CheckRT{"外置 t3e-*.js SHA-256 一致?"}
    CheckRT -->|"是"| Installed["installed = true"]
    CheckRT -->|"否 (缺失或篡改)"| Outdated["installed = false, outdated = true"]
    CheckMarker -->|"否"| Legacy{"含 LEGACY_MARKERS?"}
    Legacy -->|"是"| Outdated
    Legacy -->|"否"| Hash{"SHA-256 命中 originalHash?"}
    Hash -->|"是"| Verified["pristine = true, compat = verified"]
    Hash -->|"否"| Trial["试跑 apply + 语法 + AST 门禁"]
    Trial -->|"通过"| Adapted["pristine = true, compat = auto-adapted"]
    Trial -->|"失败"| Unknown["pristine = false (fail-closed 中止)"]
```

- **裸 `repair` 方案恢复优先级**（`inferRepairPlanOptions()`）：
  1. 优先读取存活归档中的 `t3e-build-meta.json` 的 `plan`（精确保留 `--packs`、`--no-desktop-tray`、`--official`、`exactPatchIds`；Windows 下即便 `app.asar` 已截断损坏，也能从存活的 `server.asar` 读出完整 `plan`）。
  2. 若无 `buildMeta.plan`（早期版本升级），从所有可识别模块的 `installed | outdated` 状态反推出 `packs` 与 `excludePatchIds`。
  3. 若归档均为纯净原版且无 `buildMeta.plan`（典型官方 T3 Code 原生覆盖升级场景），回退读取用户数据目录中随安装事务同步持久化的 `.t3code-enhancer-plan.json`（`readSavedInstallPlan()`），避免裸跑 `repair` 误退化为 `theme-only`；`uninstall` 卸载时自动清理该文件。
  4. 判定是否可跳过重建时，`matchesSelectedPatches()` 不仅确认已选模块全为 `installed`，还确认**同文件无残留未选中的补丁**，避免缩减模块组合时误跳过。

### 3.4 流程 D：主题三层分离与所有权保护

主题 CSS 按两条边界注释分层，`--official` 只取第一层。托管识别靠元数据和 SHA-256 白名单，用户自制的同名主题先备份。分层规则见[主题模块的三层结构](modules/theme.md#3-三层结构)，覆写保护与卸载恢复见[托管与事务](modules/theme.md#5-托管与事务)。

---

## 4. 关键子系统设计方案归档

### 4.1 零依赖 JS 词法/结构分析与跨版本适配（`lib/js-ast.cjs` + `lib/resolver.cjs`）

T3 Code 前端由 Rolldown + React Compiler 构建，升级后必然发生：**chunk 哈希重命名、短混淆标识符漂移、React Compiler 缓存数组 `t[N]` 偏移**。本项目的四层解耦方案：

1. **文件级语义指纹（`targetSpec`）**：`preferredRegex` 做 O(1) 快速路径，未命中时按 `pathRegex` 扫描 `includes` / `anyIncludes` / `excludes` / `match` 唯一命中；已打过补丁的文件靠 `marker` / `legacyMarkers` 识别，并显式排除 `/t3e-[^/]+\.js$/`。
2. **跨 chunk 导出语义解析**：
   - `ctx.resolveImportedAlias(specifierMatcher, exportPredicate, label)`：追踪目标 chunk 的源码声明 `decl(local)`（例如 `useModelTraits` 查 `selectValue:`/`changeSelect:`/`changeBoolean:`，`threadAtoms` 查 `.threadAtom(` + `.quietThreadAtom(`，`atomRegistry` 查 `.subscribe(` + `{value:${local}}`），反查实际导出名再映射到当前 chunk 的本地别名。
   - `ctx.ensureChunkImport(chunkSpec, exportPredicate, preferredAlias, label)`：目标 chunk 尚未导入时自动生成 `import{exported as preferredAlias}from"./...";` 注入顶部。
3. **函数边界与 React Compiler 槽位分配**：
   - `findUniqueFunction()` / `findEnclosingFunction()` 在词法 token 流中精准定界函数，屏蔽字符串/注释/正则中的伪花括号干扰。
   - `ctx.allocateMemoSlots(fnSource, count)` 解析 `(0,Q.c)(N)` 缓存容量声明，自动递增 `N` 并返回安全可用槽位索引，避免与宿主后续版本新增的 memo 槽位冲突。
4. **静态作用域门禁（`verifyInjectedScope`）**：对所有 `ctx.recordInjectedCode()` 登记的注入代码做自由标识符分析，确认每个引用均存在于最终宿主顶层声明、`import` 绑定、标准全局表或补丁白名单中，拦截“注入了失效混淆名但语法合法”的静默崩溃。

### 4.2 外置 ESM 运行时与实时输出速度隔离架构（`lib/runtime/usage-rings-ui.mjs`）

- **统一运行时契约**：7 个外置模块均为纯 ESM、零 `import`，导出 `createXxxRuntime(host)` 工厂函数及可单测纯函数。`mountRuntime()` 将其独立写入 ASAR 资产目录并按内容 SHA-256 命名，既免除对宿主大 chunk 的臃肿污染，又让 `verifyRuntimeAssets()` 与 `inspectArchive()` 可逐字节校验运行时完整性。
- **实时速度的隔离订阅**（重要范例）：宿主主视图订阅的投影剥掉了流式文本，本工具在独立的子 Provider 里另订完整投影，只更新隔离的 Context，对话树不重渲染。订阅方式、统计口径和时间字段解析见[输入框模块](modules/usage-rings.md#33-实时速度隔离订阅)。

### 4.3 全链路 5 项去遥测盾（`lib/patches/no-telemetry.cjs`）

服务端核心、Relay、前端 Client、设置界面和 Electron 主进程各一个补丁。目标文件、处理方式、拦截域名和边界见[隐私模块的五层防护](modules/privacy.md#2-五层防护)。

### 4.4 三端平台适配差异矩阵

| 维度 | Windows（`cli.cjs`） | Linux AppImage（`linux.cjs`） | Linux `.deb`/解包（`cli.cjs`） | macOS（`macos.cjs`，Apple Silicon 实测） |
| --- | --- | --- | --- | --- |
| 归档形态 | `server.asar` + `app.asar` 双档分离 | 单档合并 `app.asar`（解压 `squashfs-root`） | 单档合并 `app.asar` | 单档合并 `app.asar`（独立副本 `.app`） |
| 补丁数 | 20（server）+ 2（desktop） | 22 | 22 | 22（通用）+ 1（独立模式专用的 `macos-user-data`） |
| 运行态检测 | PowerShell / WMI 进程检查 + 文件锁 | `/proc` 可执行文件/路径检测（`isLinuxAppRunning`） | 同左 | `lsof -w -t` 按可执行文件 inode 检测 |
| 隔离与启动 | 原地替换 + `.before-t3code-enhancer` 备份 | `~/.local/share/t3code-enhancer/` + `launch.sh`（端口 3774） | 原地替换 + 备份 | `~/Applications/T3 Code Enhancer.app` + `Info.plist` + ad-hoc `codesign` |
| 特殊约束 | 关闭托盘后才可写入 | 首装校验官方 AppImage SHA-256 | 支持 `--asar` | 禁止 `--asar` 原地改 `.app`，必须经 `--app` 重建并更新 `ElectronAsarIntegrity` |

### 4.5 构建测试与浏览器交互测试

`tests/verify.cjs` 的三种执行模式和使用时机见[测试分层](../AGENTS.md#4-测试分层与修改检查清单)。其中 Suite 17 用合成的 `v0.1.99` 归档检验 chunk 重命名、标识符改名、memo 槽位偏移、跨 chunk 导出、失配中止和 ESM 链接。Suite 18 检验三端归档、安装、损坏修复、缩减方案和事务回滚。两者均通过 `createSlimAsar()` 从基线提取目标 chunk 及其直接依赖。

#### 独立浏览器测试（Windows）

从仓库运行 `npm run test:e2e`。测试使用本机 T3 Code 安装目录的原版基线构建临时 server.asar，启动独立服务、空白项目和 Chrome 配置目录。当前桌面客户端可以继续运行。测试要求已安装 Chrome 和 T3 Code，非默认位置的浏览器可通过 `T3E_CHROME` 指定；`T3E_ELECTRON` 可指定与基线配套的 T3 Code 可执行文件。

测试切换五款内置主题、默认外观和 ChatGPT App，核对实际生效的主题 ID 与明暗模式。在单栏测量图标和侧栏按钮，在分栏测量活动标签和启动台卡片。随后点击互换、最大化、收起和还原控件，并在 720 px 窄窗复查标题栏。Chrome 中模拟了 Electron 的 `wco`、标题栏拖动区域及 144 px 原生按钮占位。真实窗口的按钮、系统托盘和模型请求需要单独验证。

若需保留 PNG，在运行前设置 PowerShell 环境变量 `$env:T3E_SCREENSHOTS = Join-Path $env:TEMP 't3e-cross-theme-review'`。测试会更新该目录中对应场景的截图。正常结束和断言失败均会清理临时服务、浏览器及其工作目录。

---

## 5. 常见开发任务直达路径（Playbook）

1. **修改已有前端 UI / 交互**（如额度圈、实时速度、时间线、内联 Diff、浮窗）：
   - 先读对应模块文档 [docs/modules/](../README.md#文档导航)，确认设计意图、关键约束与测试映射；
   - 优先只改对应 `lib/runtime/<name>.mjs`（保持零 `import`）；
   - 若需增减宿主注入符号或改动宿主 JSX 挂载点，再改 `lib/patches/<name>.cjs` 并**递增 `MARKER` + 旧标入 `LEGACY_MARKERS`**；
   - 在 `tests/verify.cjs` 对应 Suite 补回归用例 → 跑 `git diff --check && npm run test:unit && npm test`。
2. **适配 T3 Code 新版本**：按[维护与升级](MAINTAINER_WORKFLOW.md#上游升级适配)探测、修复锚点和刷新基线，完成对应门禁。
3. **新增原子补丁或外置运行时**：
   - 在 `lib/patches/` 实现补丁（必须提供 `targetSpec`、`marker`、`legacyMarkers`、`originalHash`，注入代码经 `ctx.recordInjectedCode()` 登记）；
   - 同步登记到 `lib/engine.cjs`（`ALL_PATCHES`，若带外置运行时再登记 `PATCH_RUNTIME_NAMES`）与 `lib/packs.cjs`（`PACKS` 及需要联动禁用时的 `PATCH_GROUPS`）；
   - 在 `tests/verify.cjs` 补齐行为验证并更新 `ALL_PATCHES.length` 断言。
4. **打包 ZIP**：按[发版阶段](MAINTAINER_WORKFLOW.md#阶段-5review-修复与发版人工卡点-2)核对版本、完整门禁、脚本权限和解压校验。

# 模块：文件侧栏三段视图（files-explorer）

> [模块索引](README.md) · [功能详解 §5](../FEATURES.md#5-对话时间线行内-diff-与文件栏)

## 1. 定位

把 T3 Code 右侧「文件」面板升级为 ChatGPT 风格的三段式变更浏览：

1. **所有更改**：一行入口，显示变更文件数，点击打开独立的「变更」栏。
2. **已更改的文件**：只含变更文件的目录树，支持搜索。
3. **所有文件**：普通文件树浏览。

- 补丁：`lib/patches/files-changes-explorer.cjs`（Marker `T3_FILES_CHANGES_EXPLORER_V15`）
- 运行时：`lib/runtime/files-explorer-ui.mjs`
- 目标：`FilePreviewPanel-*.js`
- 归属 Pack：`chat`

## 2. 用户可见行为

- 右侧文件面板上下分三段：「所有更改」入口、「已更改的文件」、「所有文件」，后两段可分别折叠。
- 「已更改的文件」按 git 变更构建树，目录可展开/收起。新文件标 `+`，修改过的标圆点；不显示增删行数。
- 工作区干净但分支已有提交时，上半区照常显示。运行时用 `gitQueries.status` 读取工作区文件与分支基准，再用 `reviewQueries.diffPreview` 请求 `metadataOnly: true`。从返回的 `sources` 取出 `branch-range` 文件，与工作区文件按归一化路径合并。同一路径只显示一次，新增标记取自变更类型。
- 搜索框只过滤文件，不破坏目录层级；清空搜索后恢复完整树。
- 「全部展开/收起」与三段视图联动；展开状态在切换后保持一致。
- 点击「已更改的文件」里的文件名，左侧显示该文件的红绿 Diff，右侧保留两棵树。行尾图标打开同一份 Diff 并滚到第一处增删。分支比较有该文件时优先显示分支 Diff，其余显示工作区 Diff。点击「查看预览」或在「所有文件」里打开文件时显示普通文件预览。
- 空状态、加载态、错误态分别显示，不把加载中误显示成“无更改”。

## 3. 实现结构

### 3.1 补丁注入点

1. **跨 chunk 依赖**：按语义解析 Git 与 Review 查询、宿主 Diff 解析器和 `FileDiff`，以及文件栏和变更栏的状态入口。
2. **memo 锚点**：定位 `FilePreviewPanel` 的 React Compiler memo 条件（`resizable` + 子组件 + `onClick` / `onKeyDown`），在条件中追加 `threadRef` 比较，确保切换会话时重建布局。
3. **内容锚点**：用 `T3FilesChangesLayout` 接管 `data-file-browser-panel` 的树布局，用 `T3FilePreviewContent` 包裹其左侧文件正文。
4. **展开全部同步**：若宿主存在 `expandAll` 回调，注入 `t3FeExpandRef`，让三段视图与宿主展开状态同步。
5. **扁平行 CSS**：在宿主 `unsafeCSS` 后追加 `[data-item-section]` / `[data-item-flattened-subitems]` 的修正，保证文件树行在窄宽度下不被挤断。

### 3.2 运行时

| 导出 | 职责 |
| --- | --- |
| `t3NormalizeRelPath(raw)` | 去 `./`、统一 `/`、Windows 盘符小写 |
| `t3BuildChangedFileTree(files, query)` | 把 git 变更文件构建成目录树，按查询过滤 |
| `T3FeChangedTreeNodes` | 渲染「已更改的文件」树 |
| `T3FilesChangesLayout` | 三段布局壳：header、error、more、loading、allFiles |
| `T3FilePreviewContent` | 按宿主文件打开请求决定显示普通预览还是单文件 Diff |
| `createFilesExplorerRuntime(host)` | 注入 Git 查询、Diff 渲染和面板状态依赖 |

## 4. 关键设计约束

- **目录树只由变更文件构建**：变更树不扫描全仓库，避免大仓库卡顿。
- **搜索只过滤文件**：目录节点保留其祖先链，不能因为过滤把空目录留下。
- **选中状态共享**：文件名和徽标都走宿主 `onOpenFile`，复用其标签、面包屑和文件树选中状态。单文件 Diff 通过 Review 查询按需加载。
- **展开状态**：三段视图的展开/收起通过 `expandAllSyncRef` 与宿主同步；切换会话时重置。
- **路径归一化**：与 timeline/inline-diff 使用同一套规则，避免同一文件在不同视图里显示为两个。

## 5. 升级锚点

- 目标指纹：`FilePreviewPanel` + `hostFolder` / `onOpenFile`，并满足 `selectedPath` / `selectedFilePath` 之一 + `data-file-browser-panel` / `searchQuery` 之一。
- 关键结构：memo 条件、左侧文件正文、`data-file-browser-panel` 返回 JSX、`expandAll` 回调、`unsafeCSS`。
- 跨 chunk：`vcs`、`review`、`query`、`diffPanelStore`、`rightPanelStore` 的语义特征。
- 文件正文使用宿主 FileDiff。通过组件的 EditContext 错误消息识别 chunk，再核对导出声明是否同时包含 fileDiff、renderHeaderFilenameSuffix 和 disableWorkerPool。原版文件面板没有这条导入，精简归档需按同一语义指纹显式收录组件。
- 新版若把文件面板拆成多个组件，优先扩展 `targetSpec.includes` 与结构谓词，不要写死 chunk 文件名。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 16 `verifyFilesChangesExplorer` | 树归一化、搜索展开、三段 DOM 结构、展开全部同步；工作区干净但分支有提交时仍渲染 changed-files 行 |
| 隔离 E2E | 文件名显示分支 Diff，徽标定位第一处改动，右侧两棵树保持可见 |
| Suite 2 ~ 4 | `files-explorer-ui` 资产、桥接、Marker |
| Suite 17 | 宿主 FileDiff 改名后仍可构建并链接。导出不符的同文案 chunk 会被排除。缺失或出现两个有效候选时须报错，即使其中一个保留原文件名。 |

## 7. 边界与风险

- 「所有更改」依赖 git 状态；非 git 工作区应回退到「所有文件」，不能显示空树。
- 超大变更集（数千文件）需要保持搜索/展开流畅，避免每次渲染重建整棵树。
- 文件内 Diff 复用宿主文件导航。「所有更改」通过 `diffPanelStore` 打开独立的变更栏。

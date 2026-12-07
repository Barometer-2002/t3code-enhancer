# 模块：文件侧栏三段视图（files-explorer）

> [模块索引](README.md) · [功能详解 §5](../FEATURES.md#5-对话时间线行内-diff-与文件栏)

## 1. 定位

把 T3 Code 右侧「文件」面板升级为 ChatGPT 风格的三段式变更浏览：

1. **所有更改**：按目录树展示本轮所有变更文件，显示增删统计。
2. **已更改的文件**：只列有变更的文件，支持搜索。
3. **所有文件**：普通文件树浏览。

- 补丁：`lib/patches/files-changes-explorer.cjs`（Marker `T3_FILES_CHANGES_EXPLORER_V12`）
- 运行时：`lib/runtime/files-explorer-ui.mjs`
- 目标：`FilePreviewPanel-*.js`
- 归属 Pack：`chat`

## 2. 用户可见行为

- 右侧文件面板顶部具备三段切换：「所有更改 / 已更改的文件 / 所有文件」。
- 「所有更改」按 git 变更构建树，目录可展开/收起，文件显示 `+N -M`。
- 工作区干净但分支已有提交时，上半区不会消失：运行时读取 `status.branchChanges` 的汇总，并在需要时用 `gitQueries.diffPreview({sourceKind:"branch-range", metadataOnly:true})` 取回分支 diff 的文件列表，与工作区未提交文件合并去重。这样「已更改的文件 / 所有文件」双层结构始终反映分支真实差异。
- 搜索框只过滤文件，不破坏目录层级；清空搜索后恢复完整树。
- 「全部展开/收起」与三段视图联动；展开状态在切换后保持一致。
- 点击文件在右侧打开预览/Diff，与行内 Diff 的文件链接共享选中状态。
- 空状态、加载态、错误态分别显示，不把加载中误显示成“无更改”。

## 3. 实现结构

### 3.1 补丁注入点

1. **跨 chunk 依赖**：`ctx.ensureChunkImport` 解析 `gitQueries.refreshStatus`、`useQuery`、`diffPanelStore.selectGitScope`、`rightPanelStore.pendingMaximizeThreadKey`。
2. **memo 锚点**：定位 `FilePreviewPanel` 的 React Compiler memo 条件（`resizable` + 子组件 + `onClick` / `onKeyDown`），在条件中追加 `threadRef` 比较，确保切换会话时重建布局。
3. **返回锚点**：定位 `data-file-browser-panel` 的返回 JSX，把原生子节点（header/error/more/loading/allFiles）替换为 `T3FilesChangesLayout`，透传 `environmentId`、`cwd`、`threadRef`、`searchQuery`、`selectedPath`、`onOpenFile`、`hostFolder`。
4. **展开全部同步**：若宿主存在 `expandAll` 回调，注入 `t3FeExpandRef`，让三段视图与宿主展开状态同步。
5. **扁平行 CSS**：在宿主 `unsafeCSS` 后追加 `[data-item-section]` / `[data-item-flattened-subitems]` 的修正，保证文件树行在窄宽度下不被挤断。

### 3.2 运行时

| 导出 | 职责 |
| --- | --- |
| `t3NormalizeRelPath(raw)` | 去 `./`、统一 `/`、Windows 盘符小写 |
| `t3BuildChangedFileTree(files, query)` | 把 git 变更文件构建成目录树，按查询过滤 |
| `T3FeChangedTreeNodes` | 渲染「所有更改」树 |
| `T3FilesChangesLayout` | 三段布局壳：header、error、more、loading、allFiles |
| `createFilesExplorerRuntime(host)` | 注入 `gitQueries` / `useQuery` / `diffPanelStore` / `rightPanelStore` |

## 4. 关键设计约束

- **目录树只由变更文件构建**：「所有更改」不扫描全仓库，避免大仓库卡顿。
- **搜索只过滤文件**：目录节点保留其祖先链，不能因为过滤把空目录留下。
- **选中状态共享**：点击文件仍走宿主 `onOpenFile`，不自己发请求。
- **展开状态**：三段视图的展开/收起通过 `expandAllSyncRef` 与宿主同步；切换会话时重置。
- **路径归一化**：与 timeline/inline-diff 使用同一套规则，避免同一文件在不同视图里显示为两个。

## 5. 升级锚点

- 目标指纹：`FilePreviewPanel` + `hostFolder` / `onOpenFile`，并满足 `selectedPath` / `selectedFilePath` 之一 + `data-file-browser-panel` / `searchQuery` 之一。
- 关键结构：memo 条件、`data-file-browser-panel` 返回 JSX、`expandAll` 回调、`unsafeCSS`。
- 跨 chunk：`vcs`、`query`、`diffPanelStore`、`rightPanelStore` 的语义特征。
- 新版若把文件面板拆成多个组件，优先扩展 `targetSpec.includes` 与结构谓词，不要写死 chunk 文件名。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 16 `verifyFilesChangesExplorer` | 树归一化、搜索展开、三段 DOM 结构、展开全部同步；工作区干净但分支有提交时仍渲染 changed-files 行 |
| Suite 2 ~ 4 | `files-explorer-ui` 资产、桥接、Marker |
| Suite 17 | 跨版本变异下的语义定位 |

## 7. 边界与风险

- 「所有更改」依赖 git 状态；非 git 工作区应回退到「所有文件」，不能显示空树。
- 超大变更集（数千文件）需要保持搜索/展开流畅，避免每次渲染重建整棵树。
- 与 `inline-file-diff-side-reveal` 共享 `selectedPath` / `diffPanelStore`，修改选中逻辑必须两模块联测。

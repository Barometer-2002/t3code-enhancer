# 模块：行内 Diff 与侧栏定位（inline-diff）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

`inline-diff` 让用户不必离开对话就能看到文件改动：点击时间线里的文件编辑条目，就地展开红绿行内 Diff；点击文件名可跳到右侧 Diff 栏并定位到同一文件。0.1.17 起上游已移除「部分请求较慢」弹窗，原静默慢请求补丁随之退役。

- 主补丁：`lib/patches/inline-file-diff.cjs`（Marker `T3_INLINE_FILE_DIFF_V17`）
- 侧栏定位：`inline-file-diff-side-reveal`（Marker `T3_INLINE_FILE_DIFF_SIDE_REVEAL_V9`）
- 运行时：`lib/runtime/inline-diff-ui.mjs`
- 归属 Pack：`chat` / 联动组 `DIFF`

## 2. 用户可见行为

- 时间线中的 `file_change` 条目显示增删统计（`+N -M`），点击展开统一 Diff 卡片。
- Diff 卡片按行着色：新增绿、删除红、上下文灰、hunk 头弱化；长 Diff 限行（卡片 320 行），避免撑爆对话。
- 点击文件名/行内链接跳到右侧「文件」Diff 栏，并自动选中对应文件、展开对应 scope。
- 若当前 turn 的 checkpoint diff 不含该文件，但工作区 unstaged 改动包含，自动回退到 unstaged scope。

## 3. 实现结构

### 3.1 主补丁（时间线）

1. `ctx.ensureChunkImport` 解析跨 chunk 依赖：`checkpointSummariesAtom`、`useCheckpointDiff`、`parseCheckpointDiff`、`observeIntersection`、`reviewQueries` / `useQuery`。
2. 解析 React/JSX 绑定，定位时间线 inspector 组件与 `useTurnItemDetail` 调用。
3. 放宽 detail gate：`file_change` 类型即使没有 output 也允许进入行内卡片。
4. 替换 inspector 返回：`file_change` 时渲染 `T3InlineFileDiffCardMemo`，透传 `item`、`projectedItem`、`detail`、`workspaceRoot`、`cwd`、`onOpenToolDiff`。
5. 替换行标签：`file_change` 时渲染 `T3FileChangeRowLabelMemo`，显示文件名、增删统计、展开状态。
6. 通过 `mountRuntime` 挂载 `inline-diff-ui`。

### 3.2 侧栏定位补丁（DiffPanel）

- 解析 `DiffPanel` 的 selection、turn scope、`tool-call` 变量、`turnFetchTail`、`hideFilter`、`revealAnchor`、`parsePatch` 等结构。
- 注入 `t3PickToolDiffFallback`：当 `tool-call` 没有可用的 turn diff 时，尝试工作区 unstaged diff；如果仍无，则保持原行为。
- `t3CheckpointHasFile` 判断当前 turn diff 是否包含目标文件；不包含且存在 unstaged 改动时，切到 `unstaged` scope。
- `t3ResolveRevealPath` 在过滤后的文件列表里定位目标文件，必要时展开对应行。
- 通过 `createSideRevealHelpers({ extractToolPatch, parsePatch, getFileName })` 注入宿主解析函数，运行时本身不依赖混淆名。

### 3.3 已退役：静默慢请求补丁

`inline-file-diff-quiet-review-toast`（Marker `T3_QUIET_REVIEW_SLOW_TOAST_V1`）在 0.1.17 失去目标：上游不再弹出慢请求提示。该 Marker 保留在 `inline-file-diff` 的 `LEGACY_MARKERS` 中，以便清理旧安装包。

### 3.4 运行时纯函数

| 函数 | 职责 |
| --- | --- |
| `t3ParseUnifiedDiff(diffStr, oldStr, newStr, maxRows)` | 解析 unified diff 或旧/新文本，生成行模型（新增/删除/上下文/hunk） |
| `t3CheckpointPath(path, roots)` | 把文件路径解析为 checkpoint 相对路径 |
| `t3NormDiffPath(value)` | 统一路径分隔符/盘符 |
| `t3DiffMatchesTarget(file, target, workspaceRoot)` | 判断 Diff 文件是否匹配目标 |
| `createSideRevealHelpers(host)` | 用宿主 `extractToolPatch` / `parsePatch` / `getFileName` 实现回退与定位 |
| `createInlineDiffRuntime(host)` | 创建 `T3FileChangeRowLabel`、`T3InlineFileDiffCard` 及 memo 版本 |

## 4. 关键设计约束

- **不重复请求 Diff**：优先使用宿主已有的 checkpoint diff / tool patch；只有缺失时才走工作区回退。
- **限行**：卡片最多 320 行；`maxRows` 是防御性上限，不要为了“完整”无限渲染。
- **路径匹配**：Windows 盘符路径大小写不敏感；Linux 保持原样。
- **pending 状态**：`detail.pending` 时不启用 checkpoint/working tree 回退，避免读到半成品。
- **复制/跳转**：复制按钮与侧栏跳转沿用宿主能力，不自己发 RPC。
- **运行时零 `import`**：所有宿主依赖通过工厂注入。

## 5. 升级锚点

- 主补丁：`THREAD_TIMELINE` 指纹 + inspector 结构（`item` / `output` / `onInitialOutputReady`）、`useTurnItemDetail`、detail gate、行标签 JSX、`file_change` 类型。
- 侧栏：`DiffPanel` 指纹（`tool-call:`、`revealRequestId`、`checkpointTurnCount`）、selection 结构、`turnFetchTail`、`hideFilter`、`parsePatch`、`extractToolPatch`。
- 静默：`runtime` 指纹（`pullRequests.`、`subscribe`、`slow-rpc-ack-requests`）+ 过滤函数结构。
- 新版若把 unified diff 字段改名（`diffStr` / `oldStr` / `newStr`），必须同步运行时解析与测试。
- 0.1.17：`DiffPanel` 选区之前多出一个同形查询，「检查点尾部」锚点必须选后面紧跟 keep-last 缓存的那个，并位于选区之后（否则 `t3GitMode` 先读后声明，面板直接崩）。计数格式化器变成组件局部名，桥接前要确认是模块级绑定，取不到就传 `void 0`，运行时退回 `Intl.NumberFormat`。
- 0.1.18：组件局部的计数格式化器与一个无关的模块级导入重名，只检查“是否模块级绑定”会误判，还要确认声明本身在格式化数字。行标签改为内联的 `label:`。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 9 `verifyInlineEditDetail` | 行内 Diff 展开/折叠、行级着色、增删统计、共享行总计 |
| Suite 12 | 侧栏定位、tool-call 回退 |
| Suite 4 | `inline-diff-ui` 资产、桥接、Marker |
| `tests/e2e-real.cjs` | 真实浏览器中的 Diff 卡片与侧栏跳转 |

## 7. 边界与风险

- 超长 Diff 只显示前 320 行，需在 UI 上明确提示“已截断”，不能假装完整。
- 若宿主把 `file_change` 的 `diffStr` 改成结构化 patch，`t3ParseUnifiedDiff` 必须新增分支，不能静默显示空卡片。
- 侧栏回退到 unstaged 只在用户点击文件链接时发生，不能影响用户主动选择的其他 scope。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| C06 | 对话 → 行内 Diff | 点击编辑打开红绿 Diff，检查行号、hunk、复制与折叠 | 自动；历史隔离界面通过展开和复制 |
| C07 | 对话 → Diff 来源 | 优先使用该轮记录或检查点；缺失时回退工作区；详细路径和改名前后路径正确 | 自动；历史隔离窗核对了路径与侧栏打开 |
| C08 | 对话 → 文件名或查看差异 | 右侧打开正确文件与范围；关闭后对话仍可操作 | 历史隔离通过；边界由自动测试覆盖 |

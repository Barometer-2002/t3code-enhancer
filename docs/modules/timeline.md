# 模块：对话时间线（timeline）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

`timeline` 覆盖三项功能：

1. **折叠联动**：收起父级（回合 / 尝试 / 工具组）时，同步清空该分支下所有下级展开状态，不影响同级其他回合。
2. **同文件折叠**：连续读/写同一文件时，把重复条目折叠为单行摘要，汇总行号/增删统计；外层计数去重。
3. **整轮改动汇总**：最终回复下方展示该轮 Git 检查点的文件数、增删和逐文件跳转。

- 主补丁：`lib/patches/timeline-collapse.cjs`（Marker `T3_TIMELINE_CASCADE_V14`）
- 摘要补丁：`timeline-collapse-summary`（Marker `T3_TIMELINE_SUMMARY_V5`）
- 运行时：`lib/runtime/timeline-ui.mjs`
- 目标：`ReadOnlyThreadTimeline-*.js`（主）、`PierreEntryIcon-*.js`（摘要）
- 归属 Pack：`chat` / 联动组 `TIMELINE`

## 2. 用户可见行为

- 收起「工作过程」组时，下级工具行、尝试折叠、文件折叠全部收起；再次展开时从干净状态开始。
- 一级工具列表平铺，展开后的竖线与上级工具图标中线对齐。同文件组的竖线以本组图标为基准，二级输出保留自己的盒子和滚动容器。
- 连续的文件读取或编辑操作按路径折叠为一行摘要，显示读取次数与范围，或编辑次数与增删统计。宿主归类为命令执行的 PowerShell 读取仍显示为命令行。
- 点击折叠行可展开子项；点击文件改动条目仍可打开 Diff（与 inline-diff 模块协作）。
- 有文件改动的已完成轮次显示一张默认收起的汇总卡。展开列表后，点击文件会打开本轮 Diff 并定位该文件。
- 时间线活动行统一 14px 字号、4–6px 间距节奏，与 Codex 过程树对齐（详见 [主题设计规范 §3.5](theme.md#35-图标线宽与过程行)）。

## 3. 实现结构

### 3.1 主补丁

- 用 `findEnclosingFunction` 定位含 `"Tool calls"` 锚点的工具组组件，解析 `timelineCtx`、`useI18n`、`viewedImagesHook`、`workGroupCtx`、`workEntryRow` 等局部符号。
- 定位 `WorkEntryRow` 内部的 `data-v2-item-type`、`fallbackName`、`rotate-90`、`timestampFormat` 等结构，取得 `WorkRow` / `WorkIcon` / `ChevronRight` / `Timestamp`。
- 通过 `ctx.resolveImportedAlias` 解析 `resolveRelPath`、`getAction`、`isEntryFailed`、`extractPaths`、`extractReadDetailPath`，失败时回退到结构正则。
- 在宿主 disclosure handlers 块注入 `clearHiddenTimelineRows`，在 `turn-fold` / work group / `attempt-fold` 回调中调用运行时 `resetHiddenDisclosures()`。
- **0.1.14 契约**：工具组 props 从 `disclosureAnchorKey` 改名为 `anchorKey`，`onToggleWorkEntry` 从三参改为单参；平铺版工具组必须按 `anchorKey` 解构并用 `onToggleEntry:(key)=>toggle(key)`，`aria-label` 使用宿主编译消息 `{$_hash:"ba2e438fdf4bed98",$_tree:"Tool calls"}`，不能直接传裸字符串给 gt-react 的 `useGT`。
- **统计导入**：`checkpointSummaries`、`checkpointDiff`、`parseCheckpointDiff`、`reviewQueries`、`useQuery` 五项独立解析（0.1.14 已部分并入 `issuePresentation`，`useQuery` 谓词为 `dataUpdatedAt:` / `isPending:`）；任一失败必须显式报错，不能再用一个大 `try/catch` 全部置空。
- 用平铺版工具组替换原组件，注入 `t3RenderSameFileChildren`，并用 `mountRuntime` 挂载 `timeline-ui`。
- 在最终回复元信息的两种挂载位置接入整轮改动卡。从宿主检查点摘要读取文件和统计，按仓库相对路径定位文件。检查点只下发合计或截断文件表时，展开卡片会按需读相邻检查点之间的 Diff。

### 3.2 摘要补丁

- 在 `session-logic` 中扩展路径键集合（`path` / `filePath` / `file_path` / `relativePath` / `filename` / `fileName` / `targetFile` / `targetPath` / `newPath` / `oldPath` 等）。
- 重写 `edit` / `read` 的文件计数函数：`edit` 优先取 `changedFiles`，否则从工具输入提取；`read` 取 `viewedImagePath` 或工具输入路径；Windows 盘符路径统一小写、去 `./` 前缀；未知路径计为 `unknown`。
- 旧版 `We` 计数函数只对 `edit` 做去重，新版扩展为 `edit` + `read`。

### 3.3 运行时纯函数

| 函数 | 职责 |
| --- | --- |
| `disclosureIds(rows)` | 收集当前行集合中的 `turn-fold` / `attempt-fold` / `file-fold` id |
| `resetHiddenDisclosures(before, after, state)` | 对比前后投影，计算需要清除的隐藏 attempt/group |
| `updateDisclosure(ids, id)` | 切换单个披露项 |
| `t3NormFilePath` / `t3ExtractWorkEntryPaths` | 规范化路径、从工具输入提取文件 |
| `t3GetFoldableFileInfo` | 判断条目是否可折叠、提取文件与操作类型 |
| `t3FormatReadRanges` | 把多次读取合并成 `1-20, 35-40` 形式 |
| `t3AggregateEditStats` | 汇总增删行数 |
| `groupSameFileEntries` | 把连续同文件条目合并为 `file-fold` 组 |
| `createTimelineRuntime(host)` | 创建 `T3SameFileGroup` / `t3RenderSameFileChildren` 组件 |

## 4. 关键设计约束

- **不能跨分支清空**：`resetHiddenDisclosures` 只清除当前分支对应的 attempt/group id；其他回合的展开状态必须保留。
- **路径归一化**：比较前统一 `/`、去 `./`、Windows 盘符小写；否则同一文件会被当成两个。
- **读取范围去重**：重复的范围标签只列一次。摘要显示前两个范围，其余以数量表示。
- **不改变宿主折叠语义**：只清理“被父级收起后不可见”的下级状态，不新增折叠层级。
- **运行时零 `import`**：所有宿主组件通过 `createTimelineRuntime(host)` 注入。

## 5. 升级锚点

- 主补丁：`THREAD_TIMELINE` 指纹 + `includes: ["Tool calls", "turn-fold:", "attempt-fold:"]`。
- 关键结构：工具组组件、`data-v2-item-type`、`fallbackName`、`rotate-90`、`timestampFormat`、disclosure handlers 块、`rows` 投影锚点、`workGroupViewState`、`useStableCallback` 导入。
- 整轮改动卡：两个共用同一宿主组件的最终回复元信息挂载点，其中一个为 `alwaysVisible`。同时核对检查点汇总、`selectTurn` 与右侧面板的 `open` 动作。
- 摘要补丁：`session-logic` 中的路径键数组、`extractFn`、`We` 计数函数、`V` 工具输入提取器、`Be` 读取详情提取器。
- 新增/改名路径字段时，必须同时更新摘要补丁的 `T3_PATH_KEYS` 与运行时 `t3NormFilePath`。
- 0.1.17：聊天 Markdown 出现第二个同形导出，`resolveRelPath` 的谓词要再加 ``startsWith(`//`)`` 才唯一；行声明尾部多出无初值的声明符。
- 0.1.18：闭包被编译器外提，补丁先还原再匹配；行投影函数由 HTML 渲染与 MCP App 锚点所在的函数定位；摘要补丁的目标改为 `PierreEntryIcon-*.js`。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 14 `verifySameFileFolding` | 同文件读取/编辑折叠、范围合并、统计汇总、父级联动清理 |
| Suite 12.5 `verify014Contracts` | `anchorKey`、单参 `onToggleWorkEntry`、`Tool calls` 编译消息、五项统计导入、唯一 `T3ReviewQueries` 导入 |
| Suite 4 | 构建产物中的 `timeline-ui` 资产、桥接绑定、Marker |
| Suite 17 | 跨版本变异下语义定位与 auto-adapt |
| `test:e2e` C18 | 完成轮次后显示一张汇总卡，核对本轮净增删，展开并打开对应文件的轮次 Diff |

## 7. 边界与风险

- 折叠逻辑依赖宿主投影形状；若新版把 `turnItems` 改成不同结构，`disclosureIds` 会失效，必须补映射而不是硬改 id。
- 同文件折叠只处理连续条目；跨回合/跨工具组的同文件不合并，避免误导。
- 文件路径大小写敏感平台（Linux）不能强制小写全部；当前只对 Windows 盘符路径做小写。
- T3 Code 0.1.12 通过上游 [#41317](https://github.com/pingdotgg/t3code/pull/41317) 移除原生卡片。Enhancer 在 0.1.15 基线恢复该入口，统计范围沿用 T3 Code 的整轮检查点。
- 折叠组缺少逐条增删数据时，当前会回退到轮次检查点或工作区差异。带有既存工作区变更的隔离测试中，两个编辑子项各显示 `+1/-1`，折叠组显示 `+2/-1`。验收见[本页 C04](#验收记录)。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| C01 | 对话 → 工作过程 | 展开一级平铺工具行；运行中、思考与完成态有清晰层级 | E2E 会话；不同状态细节待验 |
| C02 | 对话 → 收起父级 | 下级工具、文件组和详情同步收起；同级其他轮次保持原状态 | 自动；历史隔离有真实展开 |
| C03 | 时间线 → 连续读取 | 被识别为文件读取的连续操作按路径合并，显示次数和读取范围；可展开原始记录 | 自动覆盖结构化读取与范围去重；隔离会话中的 PowerShell 读文件命令仍显示为独立命令 |
| C04 | 时间线 → 连续编辑 | 同文件编辑汇为一行，累计增删；点击展开历史子项 | E2E 通过分组与展开。**已复现统计偏差**：两次编辑各为 `+1/-1`，该组使用差异回退后显示 `+2/-1`。 |
| C05 | 工作过程摘要 | 同一工作组内的读取和编辑各自按路径去重；无路径的条目仍计数。明细仅折叠连续的同文件操作 | 自动 |
| C18 | 回复末尾 → 整轮文件改动汇总卡 | 一张卡内展示本轮文件总数、增删总数、逐文件、展开与跳转 | 隔离 E2E 覆盖一轮两次修改同一文件的净增删、展开后文件清单及轮次 Diff 跳转。桌面视觉对照待验 |
| C20 | 时间线 → 命令和 Shell 输出 | 过程行折叠、输出滚动、退出状态与命令行文字保持各自层级 | 隔离 E2E 验证工作中、工作完成两个耗时标题与首个工具图标的横向差为 0 px。失败和长输出待验 |
| C21 | 时间线 → 轮次与重试 | 分别收起整轮与某次尝试，验证只清理该分支的展开状态 | 自动；真实重试会话待验 |

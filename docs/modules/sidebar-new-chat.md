# 模块：侧栏搜索与新聊天入口（sidebar-new-chat）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

重写 T3 Code 侧栏头部：把搜索框与新聊天入口整合成一套 32px 行节奏的头部，同时保留宿主原有的项目操作、搜索状态、快捷键与结果列表逻辑。

- 补丁：`lib/patches/sidebar-new-chat.cjs`（Marker `T3_SIDEBAR_NEW_CHAT_V10`）
- 目标：`main-*.js`（`APP_SHELL` 语义指纹）
- 归属 Pack：`workspace`

## 2. 用户可见行为

- 侧栏顶部第一行：常驻搜索框（占满剩余宽度）+ 右侧项目操作按钮组。
- 第二行：全宽「新聊天」按钮，带图标、文字与快捷键提示；`Shift+点击` 在当前项目新开对话。
- 搜索框聚焦时显示内描边；悬停/聚焦有轻底纹；清除按钮只在有搜索词时出现。
- **最近搜索**：0.1.14 宿主在搜索框内提供「最近搜索」菜单；补丁会原样保留它的历史图标、下拉菜单、单条点击回填与「清除搜索历史」，不会因为重写头部而静默丢失。若提取失败，构建直接报错，不降级。
- 搜索状态、结果列表、键盘上下选择、清空逻辑全部沿用宿主，不在补丁里重写。
- 中英文自动切换：中文环境显示「新聊天」，英文显示「New chat」。

## 3. 实现结构

- 用 `findUniqueFunction` 定位含 `"Clear thread search"` 与 `"sidebar-thread-search-results"` 的侧栏头部函数。
- 从原函数中解析 `jsx`、`searchIcon`、`inputComp`、`btnComp`、`clearIcon`、`newChatIcon`、`tFn`（`useI18n`）。
- 用完整替换函数体，注入 `.t3e-sb-*` 样式（`<style id="t3e-sb-styles">`，只注入一次）。
- 把原搜索框 + 新聊天按钮放入 `.t3e-sb-header`；项目操作按钮保留在 `.t3e-sb-actions`。
- 在原线程列表容器上补 `data-t3e-sidebar-thread-list`，用于间距修正。
- 新聊天按钮调用宿主 `onNewThread`，不做额外导航。

## 4. 关键设计约束

- **不复制宿主状态**：搜索值、结果、激活索引仍由原组件 props 提供；补丁只改布局。
- **快捷键提示**：直接使用宿主传入的 `newThreadShortcutLabel` / `newThreadInProjectShortcutLabel`，不自己猜平台。
- **gt-react 消息**：0.1.14 宿主用 `{$_hash,$_tree}` 编译消息；补丁通过 `isGtReact` 分支在编译消息与旧版纯字符串之间切换，并保留中文 fallback（搜索/清除搜索/最近搜索）。
- **无障碍**：保留 `role="combobox"`、`aria-autocomplete`、`aria-expanded`、`aria-controls`、`aria-activedescendant`。
- **样式隔离**：所有类名带 `t3e-sb-` 前缀，只影响侧栏头部；不覆盖全局按钮样式。
- **图标尺寸**：搜索图标 16px、新聊天图标 15px、清除图标 12px；行高 32px、圆角 8px，与 Codex 侧栏节奏一致。

## 5. 升级锚点

- 目标指纹：`APP_SHELL` + `includes: ["Clear thread search", "sidebar-thread-search-results"]`。
- 关键局部：`onClearSearch`、`searchInputRef`、`newThreadDisabled`、`newThreadShortcutLabel`、`showNewThreadInProjectHint`。
- 若新版把搜索框换成非 `nativeInput` 组件，`inputMatch` 会失配；应更新结构谓词，不要写死组件名。
- 0.1.17：头部列表有 3 到 5 个子节点；搜索框新增 `onSearchFocus` 回调（重建的输入框要解构并透传 `onFocus`），最近搜索移出了头部。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 12 / 12.5 | 侧栏头部替换、搜索框属性、新聊天按钮、项目操作保留 |
| `tests/e2e-real.cjs` | 搜索行与新聊天按钮布局、点击新建。Shift+点击和最近搜索需在实际窗口里试 |

## 7. 边界与风险

- 搜索结果是宿主渲染的，补丁不负责结果高亮；改样式时只能通过 `data-t3e-sidebar-thread-list` 等稳定属性。
- 若宿主新增“最近搜索”分隔线等结构，图标匹配可能误命中；必须用唯一特征并配合 `findUniqueFunction`，不能只靠第一个 JSX。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| A06 | 侧栏顶部 | 搜索框与项目操作同排；全宽新聊天按钮在下一行 | E2E 布局与点击新建 |
| A07 | 侧栏搜索 | 输入、清空、键盘选中；历史可回填，清除历史后不再显示 | 自动检查宿主入口保留；真实历史待验 |
| A08 | 新聊天 + Shift | 普通点击打开新聊天；Shift+点击在当前项目建对话 | 普通点击 E2E；Shift 路径自动 |
| A13 | 侧栏搜索 → 新对话与项目入口 | 搜索和项目操作保留原快捷入口；检查搜索历史项与全宽新聊天的点击区域 | 自动；键盘组合与实际搜索历史待验 |

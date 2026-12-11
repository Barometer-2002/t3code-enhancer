# 模块：新建对话页布局（new-chat-layout）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

把 T3 Code 的“空状态新建对话页”从悬空居中改成 ChatGPT / Codex 风格：上方欢迎语 + 项目切换，下方吸底输入框 + 环境/项目/分支托架。

- 补丁：`lib/patches/new-chat-layout.cjs`（Marker `T3_NEW_CHAT_LAYOUT_V14`）
- 目标：`ThreadRouteView-*.js`
- 归属 Pack：`workspace`

## 2. 用户可见行为

- 空对话页显示云朵图标 + 欢迎语；欢迎语中的项目名可点击切换项目（虚线底，悬停变实线）。
- 输入框上方出现一条 16px 圆角托架：左侧显示运行环境（本机/远程）、项目/工作区、分支；右侧为更多菜单。
- 无项目时显示“选择项目”入口；可选择已有项目、创建项目或使用临时工作区。
- 更多菜单包含：项目切换、工作区/分支选择、固定项目组等宿主原有能力。
- 输入框吸底，欢迎语区域自适应剩余高度；窄窗/小高度下不重叠。
- 中英文自动切换；欢迎语文案与宿主 `useI18n` 保持一致。

## 3. 实现结构

### 3.1 符号提取

`extractChatSymbols()` 从 `ThreadRouteView` 中定位项目选择器函数（`activeProjectRef` / `activeProjectTitle` / `scratchWorkspaceRootFor`），并解析：

- React / JSX / `cn`；
- 分支选择器组件（`effectiveEnvModeOverride` / `activeThreadBranchOverride`）；
- draft store、项目列表、环境列表、scratch 项目、项目组/固定状态；
- 搜索/过滤、项目选择回调、快捷键格式化、更多菜单、项目图标等约 40 个宿主符号。

补丁同时支持 `0.1.12` 的显式 store hooks 与 `0.1.13` 的 draft-switch helper 两种宿主形态。

### 3.2 注入组件

| 组件 | 职责 |
| --- | --- |
| `T3NewChatHero` | 云朵图标 + 欢迎语 + 可点击项目名 |
| `T3NewChatTray` | 吸底托架：环境/项目/分支/更多菜单 |
| `T3NewChatCloudIcon` / `T3LaptopIcon` / `T3RemoteIcon` / `T3FolderIcon` / `T3DotsIcon` / `T3WorktreeIcon` / `T3BranchIcon` / `T3ClearCircleIcon` / `T3CloseXIcon` | 内联 SVG，线宽 1.6–2.1，不依赖 Lucide |

- 用 `T3NewChatHero` 替换宿主空状态标题区域。
- 用 `T3NewChatTray` 替换/包裹输入框上方的原生托架。
- 在容器上加 `data-t3e-new-chat-layout="true"` 与 `data-chat-composer-overlay`，样式只作用于该状态。

### 3.3 样式

- Hero：`flex:1`、居中、`gap:12px`、`padding:24px var(--chat-lane-inset-end, 24px) 32px var(--chat-lane-inset-start, 24px)`；右侧详情卡或分栏改变 chat lane 内缩时，标题与底部输入框保持同一中轴。标题 28px/400/1.35，项目名虚线底。
- Tray：`margin: 0 var(--chat-composer-drawer-inset, 22px) 0`、`border-radius:16px 16px 0 0`、`padding:5px 12px`，与输入框上沿零重叠贴合。
- 环境/项目按钮 30px 高、胶囊圆角；分支按钮 28px；更多按钮 28px 圆形。
- 所有颜色走 `--cx-*` 变量，深色模式自动继承。

## 4. 关键设计约束

- **不复制宿主业务**：项目切换、分支切换、创建项目、固定项目组全部调用宿主回调；补丁只负责呈现与布局。
- **空状态判定**：只有真正的空 draft 才启用；已有消息/运行中的会话不显示 Hero/Tray。
- **零重叠**：托架与输入框上沿必须齐平，不能出现 14px 透底；`margin` 使用宿主的 `--chat-composer-drawer-inset`。
- **两种宿主形态**：`0.1.12` 与 `0.1.13` 的 store/draft 结构不同，符号提取必须保留双分支，不能删掉旧路径。
- **i18n**：中文/英文硬编码只用于本工具新增的欢迎语；宿主文案一律走 `t()`。

## 5. 升级锚点

- 目标：`THREAD_ROUTE` 指纹 + `activeProjectRef` / `activeProjectTitle` / `scratchWorkspaceRootFor`。
- 关键结构：项目选择器、`data-draft-project-trigger`、draft store、`add-project` 对话框、分支选择器。
- 新版若把 draft 状态迁移到新的 store/hook，`headMatch` / `headMatchV13` 会失配；必须新增形态分支并补测试，不能只改其中一支。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 12 / 12.5 | Hero/Tray 注入、项目/分支/环境按钮、宿主回调 |
| `tests/e2e-real.cjs` | 新建页布局、托盘贴合输入框、主题切换。切换项目和分支需在实际窗口里试 |

## 7. 边界与风险

- 欢迎语中的项目名点击依赖 `[data-draft-project-trigger]`；若宿主重命名该属性，必须同步更新 `openProjectPicker()`。
- Tray 的 `border-radius` 与输入框圆角必须一起调整；只改一边会出现缺口。
- 新增 SVG 图标保持内联，不引入图标库；线宽按 Codex 的有效区间设置。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| A09 | 新聊天欢迎区 | 项目名可点；无项目可选择已有项目、新项目或临时工作区 | 自动检查入口；逐项交互待验 |
| A10 | 输入框上方托架 | 切环境、项目、工作区、分支，展开更多菜单；托架贴合输入框 | E2E 验证贴合；全部选择路径待验 |
| A11 | 窄窗与多语言 | 单列、右栏和窄窗的导航与标题不互相遮挡；中英界面显示相应文案 | E2E 布局；全量文案待验 |
| A14 | 新聊天 → 工作区更多菜单 | 固定项目组，切换分支与 worktree 后检查草稿归属 | 自动保留宿主动作；带真实项目待验 |

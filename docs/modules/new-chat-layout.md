# 模块：新建对话页布局（new-chat-layout）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

把 T3 Code 的“空状态新建对话页”从悬空居中改成 ChatGPT / Codex 风格：上方欢迎语 + 项目切换，下方吸底输入框 + 环境/项目/分支托架。

- 补丁：`lib/patches/new-chat-layout.cjs`（Marker `T3_NEW_CHAT_LAYOUT_V17`）
- 目标：`ChatView-*.js`
- 归属 Pack：`workspace`

## 2. 用户可见行为

- 空对话页显示云朵图标 + 欢迎语；欢迎语中的项目名可点击切换项目（虚线底，悬停变实线）。
- 输入框上方出现一条 16px 圆角托架，依次是运行环境（本机/远程）、项目胶囊和 `···` 更多设置。
- 点项目名打开 T3 Code 自带的项目下拉（搜索、置顶、Add project）；项目名左侧的 `⊗` 改为不在项目中工作。
- 一个可选项目都没有时显示“选择项目”按钮，直接打开添加项目对话框。
- 更多设置包含“新建工作树”开关和分支选择器；没有 Git 控件时不显示对应行。
- 宿主启用线程分组时，欢迎语下方显示当前分组。
- 输入框吸底，欢迎语区域自适应剩余高度；窄窗/小高度下不重叠。
- 中英文自动切换；欢迎语文案与宿主 `useI18n` 保持一致。

## 3. 实现结构

### 3.1 符号提取

`extractChatSymbols()` 先定位宿主的新对话标题组件（同时含 `activeProjectRef`、`activeProjectTitle`、`scratchWorkspaceRootFor`），从中取出：

- 项目、环境、scratch 项目、快捷键等宿主 hooks；
- 项目分组与可选项目计算、草稿切换与新建线程回调、添加项目对话框；
- 项目下拉组件（`ProjectPicker`，按 `{pickableGroups:` 调用点识别）。

另外单独解析 React / JSX、输入框底栏实际调用的 class 合并函数（0.1.16 有两个同形函数，不能按声明匹配），以及分支选择器组件。

### 3.2 注入组件

| 组件 | 职责 |
| --- | --- |
| `T3NewChatHero` | 云朵图标、欢迎语、可点击项目名、分组提示 |
| `T3NewChatTray` | 吸底托架：环境菜单、项目胶囊、更多设置 |
| `T3NewChatCloudIcon` / `T3LaptopIcon` / `T3RemoteIcon` / `T3FolderIcon` / `T3DotsIcon` / `T3WorktreeIcon` / `T3BranchIcon` / `T3ClearCircleIcon` | 内联 SVG，不依赖 Lucide |

- 托架里的项目下拉直接挂载宿主的 `ProjectPicker`，切换项目走宿主草稿回调并保留线程分组。
- `⊗` 调用宿主 `openScratchProject`；切换期间草稿已变化则丢弃结果。
- 分支行由 `showBranchControls ?? showGitControls` 控制，工作树开关由 `showGitControls` 控制。
- 覆盖层上加 `data-t3e-new-chat-layout="true"`，样式只作用于空草稿状态。
- 装了 `usage-rings` 时才移除右侧原生权限入口。

### 3.3 样式

- Hero：`flex:1`、居中、`gap:12px`，左右内缩取 `--chat-lane-inset-start/end`，标题与底部输入框保持同一中轴。标题 28px/400/1.35，项目名虚线底。
- Tray：`margin: 0 var(--chat-composer-drawer-inset, 22px) 0`、`border-radius:16px 16px 0 0`、`padding:5px 12px`，与输入框上沿零重叠贴合。
- 环境按钮与项目胶囊 30px 高，更多按钮 28px 圆形；胶囊内用 `[data-draft-project-trigger]` 覆盖宿主下拉触发器的样式。
- 颜色走 `--cx-*` 变量并带宿主变量回退。

## 4. 关键设计约束

- **不复制宿主业务**：项目切换与下拉、分支切换、添加项目全部用宿主组件和回调；补丁只负责呈现与布局。
- **空状态判定**：只有真正的空 draft 才启用；已有消息或运行中的会话不显示 Hero/Tray。
- **零重叠**：托架与输入框上沿必须齐平；`margin` 使用宿主的 `--chat-composer-drawer-inset`。
- **单一宿主形态**：当前只匹配 0.1.18 的标题组件和项目下拉。更早版本的基线请用对应的增强包版本。
- **i18n**：中文/英文硬编码只用于本工具新增的文案；宿主文案走 `t()`。

## 5. 升级锚点

- 目标：`THREAD_ROUTE` 指纹（`ChatView-*.js`）+ 含 `activeProjectRef` / `activeProjectTitle` / `scratchWorkspaceRootFor` 的标题组件。
- 关键结构：`{pickableGroups:` 下拉调用、`open:\`add-project\``、草稿切换回调、`showBranchControls`、底栏 `data-chat-composer-footer`。
- 符号提取逐项断言，失配时错误信息会指出缺的是哪一项。
- 0.1.17：托架属性多出可选的 `machineLocked`（与 `envLocked` 分开）。可选捕获，`canSwitchEnv` 同时受两者约束，并转发给宿主分支选择器。
- 0.1.18：布局类名与标题拆成两处，分别定位；浮层沿用宿主的类名变量。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 12 / 12.5 | Hero/Tray 注入与宿主回调契约 |
| `tests/e2e-real.cjs` | 新建页布局、托盘贴合输入框、主题切换、项目下拉打开/列出项目/Esc 关闭 |

## 7. 边界与风险

- 欢迎语中的项目名点击依赖 `[data-draft-project-trigger]`；宿主改名时同步更新 `openProjectPicker()`。
- Tray 的 `border-radius` 与输入框圆角必须一起调整。
- 实际切换项目、`⊗` 清除项目、添加项目和分组提示还没有端到端断言。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| A09 | 新聊天欢迎区 | 项目名可点；无项目可选择已有项目、新项目或临时工作区 | 0.1.16 实机（浅色）看过欢迎语与项目下拉；切换、添加项目和临时工作区待验 |
| A10 | 输入框上方托架 | 切环境、项目、工作区、分支，展开更多菜单；托架贴合输入框 | E2E 验证贴合与下拉开合；0.1.16 实机（浅色）看过更多设置里的工作树开关和分支选择器；实际切换待验 |
| A11 | 窄窗与多语言 | 单列、右栏和窄窗的导航与标题不互相遮挡；中英界面显示相应文案 | E2E 布局；全量文案待验 |
| A14 | 新聊天 → 工作区更多菜单 | 固定项目组，切换分支与 worktree 后检查草稿归属 | 0.1.16 实机（浅色）看过菜单内容；切换分支与 worktree 后的草稿归属待验 |

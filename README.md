# t3code-enhancer

<img src="assets/icon.svg" alt="" width="56" height="56" />

为 T3 Code 增加 ChatGPT App 风格主题、会话与工作区交互、系统托盘和遥测关闭选项。

**源码 `v0.2.5`** · 适配 T3 Code `0.1.15` · 需要 Node.js `20` 或以上

**[下载正式版](https://github.com/Barometer-2002/t3code-enhancer/releases/latest)** · [安装教程](#安装与使用教程) · [功能与演示](#核心体验) · [常见问题](#常见问题与排查) · [文档导航](#文档导航)

## 安装与使用教程

从[正式版下载页](https://github.com/Barometer-2002/t3code-enhancer/releases/latest)下载并解压，运行 `node --version` 确认 Node.js 为 `20` 或以上。安装器首次改动前会备份原版。

[Windows](#windows) · [Linux](#linux) · [macOS](#macos) · [选择安装方案](#选择安装方案) · [升级与还原](#日常升级修复与还原)

### Windows

1. **完全退出 T3 Code**（如果右下角系统托盘里有图标，右键点击「退出」）。
2. 双击解压目录里的 **`install.cmd`**。
3. 在弹出的窗口中按菜单选择方案（直接回车即默认完整版），看到「全部安装完成」后重新打开 T3 Code。

附带的三个快捷脚本（同样双击即用）：
- **`status.cmd`** — 查看当前已装模块与状态
- **`repair.cmd`** — 升级后或遇到异常时原地修复
- **`uninstall.cmd`** — 一键恢复到安装前的官方原版

### Linux

#### 方式 A：官方 AppImage（推荐，独立运行不影响官方版）

1. 准备好官方 [T3 Code 0.1.15 AppImage](https://github.com/pingdotgg/t3code/releases/tag/v0.1.15)。
2. 在解压目录运行：
   ```bash
   chmod +x install.sh
   ./install.sh install --appimage ~/Downloads/T3-Code-0.1.15-x86_64.AppImage
   ```
3. 通过生成的快捷脚本启动增强版：
   ```bash
   "${XDG_DATA_HOME:-$HOME/.local/share}/t3code-enhancer/launch.sh"
   ```

- 默认使用独立配置目录，与官方原版互不干扰；如需共用 `~/.t3` 数据，安装时加 `--shared-data`（两者不要同时运行）。
- 后续切换方案或升级增强包时，无需再次提供 AppImage，直接运行 `./install.sh repair` 或 `node linux.cjs install --preset <方案名>` 即可。

#### 方式 B：`.deb` 或解压版

先退出 T3 Code，再在终端执行：

```bash
chmod +x install.sh
./install.sh
```

若安装在自定义目录未能自动探测，可用 `--asar` 指定路径，详见 [CLI 参考](#cli-命令参考)。

### macOS

安装器在 `~/Applications` 生成独立的 `T3 Code Enhancer.app`。Apple Silicon 上的安装、启动、托盘、升级与卸载曾在 macOS 27 和 T3 Code `0.1.12` 验证。

```bash
chmod +x install.sh
./install.sh install --app "/Applications/T3 Code (Beta).app"
open "$HOME/Applications/T3 Code Enhancer.app"
```

- 增强版默认使用独立数据目录，可与官方版并存。
- 如需与官方版共用数据，安装时追加 `--shared-data`。共用设置会切到 ChatGPT App 主题（增强界面的样式都在这个主题里），卸载时恢复原主题。

### 选择安装方案

交互菜单默认选择 `full`。只装主题时可以保持 T3 Code 运行。

| 编号 / 预设 | 名称 | 适合什么情况 |
| --- | --- | --- |
| `[1]` `full`（默认） | 完整强化版 | 一步到位：主题、去遥测、输入框/额度、时间线/Diff、工作区浮窗与后台托盘 |
| `[2]` `chat-lite` | 轻量对话版 | 喜欢官方原本的分栏布局与关闭方式，只要主题、去遥测与对话增强 |
| `[3]` `clean` | 主题 + 去遥测纯净版 | 不改任何交互逻辑，只要顺眼的外观主题 + 干净的隐私防护 |
| `[4]` `privacy-only` | 纯去遥测版 | 100% 保持官方原版界面，只关闭遥测上报 |
| `[5]` `theme-only` | 纯主题版 | 只换 ChatGPT App 风格皮肤，**无需关闭 T3 Code** |

选 `[6]` 可自由组合模块。也可通过[命令行参数](#cli-命令参考)指定。

### 日常升级、修复与还原

#### 升级增强包
下载新版压缩包解压 → 退出 T3 Code → 运行修复命令即可，工具会自动延续你上次选定的预设与自定义选项：

```bash
node cli.cjs repair    # Windows 也可以直接双击 repair.cmd
```

#### T3 Code 官方更新后
1. 先运行 `node cli.cjs status`（或双击 `status.cmd`）确认兼容状态；
2. 退出 T3 Code，直接运行 `node cli.cjs repair`（或双击 `repair.cmd` / 重新执行安装）即可自动延续你上次保存的方案并覆盖生效。

程序会自动核对版本号并读取用户目录下的上次安装方案记录，绝不会用旧版本备份覆盖新版 T3 Code，也不会因官方覆盖升级把已选补丁退化为纯主题。

#### 一键恢复官方原版
随时想退回原版，退出 T3 Code 后执行：

```bash
node cli.cjs uninstall    # Windows 可以直接双击 uninstall.cmd
```

按需附带的小选项：
- 只撤回代码补丁、**保留主题**：`node cli.cjs uninstall --keep-theme`
- 还原后同时清理原版备份：`node cli.cjs uninstall --purge-backup`
- Linux / macOS 一并删除独立配置目录：`node cli.cjs uninstall --purge-profile`

## 核心体验

可按需开启主题、隐私、输入框、对话和工作区模块。

| 体验模块 | 带来什么变化 | 详情 |
| --- | --- | --- |
| **ChatGPT App 双模主题与布局** | 明暗双模主题自动激活、浅灰侧栏与卡片化主画布、侧栏常驻搜索与独立「新聊天」、顺手的新建对话吸底布局 | [详情](docs/modules/theme.md) |
| **全局视觉效果优化** | 按渲染尺寸分级的图标线宽（`1.35 / 1.5 / 1.55 / 1.65px`，对齐 Codex 有效笔画）、正文/代码/时间线排版与间距对齐、圆角表单与胶囊工具栏、文件预览/浏览器/终端与状态卡质感统一 | [详情](docs/modules/theme.md) |
| **右下角后台系统托盘** | 点 `×` 隐藏到托盘不中断长任务，单击立刻唤回，右键随时切换「直接退出」或彻底关闭 | [详情](docs/modules/desktop-tray.md) |
| **全链路隐私与去遥测** | 关闭匿名上报和相关账号识别，拦截桌面端遥测域名 | [说明](docs/modules/privacy.md) |
| **输入框、模型与实时统计** | 圆形 `+` 菜单快速附加 7 类上下文、常驻权限、思考深度滑块（最高档星空流光）、Standard / Fast / Ultrafast 速度档位与 Ultracode 开关、`5h/7d` 双环额度、机器负载三环与底栏实时 `tok/s` | [详情](docs/modules/usage-rings.md) |
| **对话时间线与行内 Diff** | 同文件连续读写自动折叠去重，对话内点击直出红绿语法高亮 Diff，文件栏升级为三段变更视图 | [详情](docs/modules/timeline.md) |
| **工作区启动台与多浮窗** | 侧栏常驻搜索与最近搜索历史、新标签页搜索栏与单键启动、标签拖出变可缩放浮窗、全屏主对话状态胶囊、`Alt+S` 一键左右互换 | [详情](docs/modules/floating-panels.md) |

## 实机演示

下列演示录制于 T3 Code `0.1.12`。

![T3 Code 工作区启动台与浮窗演示](assets/showcase/workspace.gif)

[明暗主题](assets/showcase/theme.gif) · [输入框与额度](assets/showcase/composer.gif) · [时间线与 Diff](assets/showcase/chat.gif) · [工作区浮窗](assets/showcase/workspace.gif)

## 快捷键与高频操作

| 操作 | 快捷方式 |
| --- | --- |
| 主对话与工作区换边 | `Alt+S`（macOS 为 `Option+S`），或点击右上角 `⇄` |
| 在当前项目新开对话 | 按住 `Shift` 点击侧栏「新聊天」 |
| 用键盘添加上下文 | 在 `+` 菜单中用 `↑` / `↓` 移动，`Shift+Enter` 连续附加，`Enter` 附加并关闭。`Esc` 先清空查询，再关闭菜单 |
| 从新标签页打开面板 | 无输入框聚焦时按 `B` 浏览器、`T` 终端、`F` 文件、`D` Diff、`M` 设备、`S` 侧栏对话、`P` PR、`L` 关联项 |
| 拆出或归位浮窗 | 将标签向下拖离标签栏，松手后成为浮窗。拖回标签栏可归位 |
| 从托盘唤回窗口 | Windows/Linux 单击托盘图标。右键可切换点击关闭按钮时的行为 |

## 文档导航

- [架构与补丁映射](docs/ARCHITECTURE.md)
- [维护与升级](docs/MAINTAINER_WORKFLOW.md)
- [开发约束](AGENTS.md)

| 模块 | 说明 |
| --- | --- |
| 主题与隐私 | [主题](docs/modules/theme.md) · [隐私和遥测](docs/modules/privacy.md) |
| 对话与文件 | [输入框与统计](docs/modules/usage-rings.md) · [时间线](docs/modules/timeline.md) · [行内 Diff](docs/modules/inline-diff.md) · [文件侧栏](docs/modules/files-explorer.md) |
| 工作区与桌面 | [侧栏搜索](docs/modules/sidebar-new-chat.md) · [新建对话](docs/modules/new-chat-layout.md) · [浮窗与标签页](docs/modules/floating-panels.md) · [系统托盘](docs/modules/desktop-tray.md) |

## 平台支持

- **Windows（官方桌面版）** — `0.1.15` 的原版双档构建与隔离浏览器已验证，安装前自动保留原版备份。
- **Linux x86_64（AppImage / `.deb` / 解包版）** — 早期版本实测过，`0.1.15` 仅构建测试；AppImage 默认独立目录运行、互不干扰。
- **macOS（官方 `.app`）** — `0.1.12` 时在 Apple Silicon 实测过，`0.1.15` 覆盖合并归档构建与事务测试（默认生成独立副本）；Intel Mac 尚待反馈。

## AI 一键安装与主题定制

使用或二次定制前，先分清本工具的**两个部分**（作用与修改方式不同）：
- **外观主题（[themes/chatgpt-app.json](themes/chatgpt-app.json)）**：只负责配色、字体、圆角、阴影等视觉样式。**不改客户端安装包、无需关闭 T3 Code**，另存为新主题文件后颜色和样式可以随便改、实时生效，且不影响后续升级。
- **功能补丁（`lib/patches/` + `lib/runtime/`）**：负责去遥测、托盘、`+` 菜单与额度圈、时间线 Diff、多浮窗等功能增强，通过本地重打包 ASAR 生效。**安装或更新前需彻底退出 T3 Code（含托盘）**，官方客户端覆盖升级后需运行 `repair` 恢复；如需改功能逻辑会涉及补丁锚点与测试校验，复杂度高于改主题。

你可以直接复制下面两段简短引导丢给自己的 AI：

**AI 引导安装**
```text
帮我安装 https://github.com/Barometer-2002/t3code-enhancer ：先阅读仓库说明并运行 `node cli.cjs status` 检查环境，区分纯主题（`--theme-only`，无需退出）和功能补丁预设帮我选择并安装（装功能补丁前提醒我彻底退出含托盘的 T3 Code）。
```

**AI 自定义主题配色与样式**
```text
基于 `t3code-enhancer` 的 `themes/chatgpt-app.json` 帮我定制专属 T3 Code 主题（仅改主题样式，不改客户端补丁）：另存为新文件到主题目录（如 `~/.t3/userdata/themes/my-theme.json`，不覆盖原文件，保留 `version: 1` 与三层注释），按以下偏好调整明暗色板与 `--cx-*` 样式变量，并告诉我如何实时切换预览。
我的偏好：【例如：护眼豆沙绿 / OLED 纯黑+琥珀金 / 更圆润的卡片与柔和阴影】
```

## CLI 命令参考

### 入口与子命令

统一入口为 `node cli.cjs <子命令> [选项]`（Windows 另有 `.cmd` 快捷脚本，Linux / macOS 另有 `./install.sh`、`linux.cjs` 与 `macos.cjs`）。

| 子命令 | 别名 / 标志 | 作用 |
| --- | --- | --- |
| `install` | `--install` | 按预设或模块组合安装 / 升级 |
| `status` | `--status`（无参默认） | 查看主题、备份、运行状态、兼容层级与全模块状态 |
| `repair` | `--repair` | 清理残留临时文件、校验备份并按上次选定方案重建 |
| `uninstall` | `restore` / `--uninstall` | 逐字节还原纯净原版并清理/恢复主题 |
| `build <out.asar>` | `--build` | 在副本上试构建并输出 JSON 报告（不改动当前安装） |
| `version` | `--version` / `-v` | 查看当前工具版本号与目标基线版本 |
| `help` | `--help` / `-h` | 打印命令行帮助 |

### 模块与预设选项

| 参数 | 取值 | 适用命令 | 说明 |
| --- | --- | --- | --- |
| `--interactive` | — | `install` | 打开交互式选择菜单 |
| `--preset <id>` | `full` \| `chat-lite` \| `clean` \| `privacy-only` \| `theme-only` | `install` / `repair` / `build` | 选用预设方案（与 `--packs` 互斥） |
| `--packs <a,b,c>` | `theme`, `privacy`, `composer`, `chat`, `workspace` | `install` / `repair` / `build` | 自由搭配模块（与 `--preset`、`--theme-only` 互斥） |
| `--official` | — | `install` / `repair` | 主题仅装 Layer 1 官方稳定层（适合配合 `theme-only` / `clean`） |
| `--theme-only` | — | `install` / `repair` / `uninstall` | 仅操作主题，不动客户端包（无需退出 T3 Code） |
| `--patch-only` | — | `install` / `repair` | 仅操作代码补丁。用于 `repair` 时沿用上次选择的模块和排除项，可用 `--preset` 或 `--packs` 改选。 |
| `--no-<patch-id>` | 任意补丁 ID（如 `--no-desktop-tray`） | `install` / `repair` / `build` | 排除指定原子补丁 |

#### 预设包含矩阵

| 预设 | `theme` | `privacy` | `composer` | `chat` | `workspace` |
| --- | :---: | :---: | :---: | :---: | :---: |
| `full`（默认） | ✅ | ✅ | ✅ | ✅ | ✅ |
| `chat-lite` | ✅ | ✅ | ✅ | ✅ | — |
| `clean` | ✅ | ✅ | — | — | — |
| `privacy-only` | — | ✅ | — | — | — |
| `theme-only` | ✅ | — | — | — | — |

<details>
<summary>查看 <code>--no-&lt;patch-id&gt;</code> 联动禁用组规则</summary>

以下 4 组补丁存在强依赖，排除组内任意一项会自动排除整组；其余 5 项（`usage-rings`、`files-changes-explorer`、`sidebar-new-chat`、`new-chat-layout`、`desktop-tray`）支持直接单项排除：

- **`PRIVACY`** — `no-telemetry`、`no-telemetry-relay`、`no-telemetry-client`、`no-telemetry-ui`、`no-telemetry-desktop`
- **`TIMELINE`** — `timeline-collapse`、`timeline-collapse-summary`
- **`DIFF`** — `inline-file-diff`、`inline-file-diff-side-reveal`、`inline-file-diff-quiet-review-toast`
- **`FLOATING`** — `workspace-floating-panels`、`workspace-floating-tab-bar`、`workspace-floating-preview-toolbar`、`workspace-floating-preview-responsive`、`workspace-floating-mini-player`、`workspace-floating-preview-surface`

</details>

### 平台与卸载选项

| 参数 | 适用范围 | 说明 |
| --- | --- | --- |
| `--asar <path>` | Windows / Linux 解包版 | 显式指定单个 `server.asar` 或 `app.asar`（禁用于 macOS `.app` 原地修改） |
| `--appimage <path>` | Linux | 指定官方 `T3-Code-x86_64.AppImage` 路径 |
| `--app <path>` | macOS | 指定官方 `T3 Code (Beta).app` 路径（默认 `/Applications/T3 Code (Beta).app`） |
| `--shared-data` | Linux / macOS | 与官方版共用 `~/.t3` 数据目录，并把共用设置切到 ChatGPT App 主题（卸载时恢复原主题；两者勿同时运行） |
| `--keep-theme` | `uninstall` | 卸载补丁时保留 `chatgpt-app` 主题 |
| `--purge-backup` | `uninstall` | 还原原版后一并删除 `.before-t3code-enhancer` 备份 |
| `--purge-profile` | Linux / macOS `uninstall` | 一并清理独立配置目录 |

#### 环境变量

- **`T3CODE_ASAR`** — 等价于 `--asar <path>`
- **`T3CODE_PORT`** — Linux AppImage 独立配置模式下的服务端口（默认 `3774`）

Windows 双档恢复会核对两个归档的客户端版本。单档损坏时，以仍可读取的归档版本筛选备份。当前版本无法确认或双档版本不一致时，先用同一官方安装包恢复客户端。

Linux AppImage 和 macOS 独立副本会把模块方案保存在增强版配置目录。早期安装的归档已经损坏、无法读取原方案时，用 `--preset` 或 `--packs` 指定希望恢复的模块。

### 常用命令直接复制

```bash
node cli.cjs install --interactive                    # 交互式选单
node cli.cjs install --preset full --no-desktop-tray  # 完整版，但关闭最小化到托盘
node cli.cjs install --packs theme,composer,chat      # 仅主题与纯前端交互
node cli.cjs install --preset privacy-only            # 仅 5 层去遥测，保留官方界面
node cli.cjs install --preset theme-only --official   # 仅装官方稳定主题层（无需重启）
node cli.cjs build /tmp/t3-check.asar                 # 无副作用试构建检查兼容性
node cli.cjs repair                                   # 自动延续原方案修复
node cli.cjs uninstall --purge-backup                 # 彻底还原原版并清理备份
```

## 常见问题与排查

### 安装与托盘相关

#### 提示「请先关闭所有 T3 Code 窗口」，但我明明关掉了？
右键系统右下角托盘区（或 macOS 菜单栏）中的 T3 Code 图标，点 **「退出 T3 Code」**，再重新运行命令即可。

<sub>原因：开启后台系统托盘后，点击窗口右上角 <code>×</code> 只是藏到后台，主进程仍在运行并占用文件锁。</sub>

#### 不想要「点 × 最小化到托盘」，想点一下就直接退出？
任选一种即可：
- **免重装即时切换** — 右键托盘图标 → 取消勾选 **「关闭窗口时最小化到托盘」**，立即生效且重启后记住。
- **安装时直接排除** — 运行 `node cli.cjs install --preset full --no-desktop-tray`。

#### 提示「已有 ASAR 维护命令持锁」怎么办？
确认没有其他正在运行的安装/修复终端后，删掉报错里列出的那个**空锁目录**（如 `.t3code-enhancer-asar.lock`），再跑一次 `node cli.cjs repair` 即可恢复。

<sub>原因：上次维护命令被强制关闭或意外中断时，可能遗留了空锁目录。</sub>

### 统计与显示相关

#### 底栏的 `tok/s` 速度怎么算的？为什么工具调用时数字不会归零？
底栏右侧展示的是**模型实际吐字的平均解码速度**（如 `3.5% · 61.7 tok/s`）：
- 仅统计思考、正文与计划的活跃输出耗时，剔除了首字等待（TTFT）与工具执行等待；
- 流式期间按每秒平稳更新，工具停顿期保持当前均值不闪烁归零，轮次结束后保留本轮平均速度。

#### 为什么悬停统计卡里「累计令牌」或「缓存命中率」有时显示 `—`？
**这是正常现象**。部分后端或协议（如 Antigravity ACP 的 `usage_update`）只上报当前上下文占用和上限，不上报输入/输出/缓存细分字段。为避免把“当前上下文大小”错算成“累计消耗”，缺少细分字段的指标会如实显示 `—`；仅部分回合有明细时，悬停可查看覆盖范围。

#### 用了 `--official` 后提示「部分功能补丁视觉样式可能不完整」？
`--official` 会仅保留官方白名单样式（Layer 1），若同时装了 `composer` / `chat` / `workspace` 等新增组件，会缺少配套样式。纯官方层建议搭配 `--preset theme-only` 或 `--preset clean`。

### 客户端更新与平台相关

#### T3 Code 官方更新后还能继续用吗？
先运行 `node cli.cjs status`（Windows 双击 `status.cmd`）看兼容状态：
- **`已验证 (verified)`** — 完全匹配，直接重新安装即可。
- **`跨版本自动适配 (auto-adapted)`** — 新版结构已被定位并通过静态检查。可先用 `node cli.cjs build /tmp/test.asar` 试构建，再检查关键交互。
- **`不兼容 (incompatible)`** — 上游改动较大，程序会自动中止以保护客户端；此时可先运行 `node cli.cjs install --theme-only` 继续使用主题，等待适配更新。

#### Windows 下用 `--asar` 只指定 `server.asar` 提示跳过桌面补丁？
Windows 官方安装分 `server.asar`（界面与服务）和 `app.asar`（桌面主进程）两档。直接执行 `node cli.cjs install`（不加 `--asar`）会自动成对处理；仅手动指定单档时会跳过跨档补丁，去掉 `--asar` 再运行一次即可补齐。

#### Linux AppImage 端口被占用，或者想和官方版共用数据？
- **改端口** — 启动前指定 `T3CODE_PORT=3775 "${XDG_DATA_HOME:-$HOME/.local/share}/t3code-enhancer/launch.sh"`（默认 `3774`）。
- **共用数据** — 安装时加 `--shared-data` 即可共用 `~/.t3`（注意不要同时打开官方版与增强版）。

#### macOS 为什么不能用 `--asar` 原地改包？
macOS 的 `.app` 有严格的代码签名与完整性校验，原地改包会导致应用无法启动。请始终通过 `./install.sh install --app "/Applications/T3 Code (Beta).app"` 在独立副本上重建并自动重签名。

### 问题反馈模板

遇到异常或愿意协助测试 **macOS 真机表现**，欢迎到 [GitHub Issues](https://github.com/Barometer-2002/t3code-enhancer/issues) 留言，附上以下 3 项即可最快定位：

1. **系统与版本** — 如 Windows 11 / Ubuntu 24.04 / macOS 15 + T3 Code `0.1.15` + `node cli.cjs --version` 输出
2. **当前状态** — 粘贴 `node cli.cjs status` 的完整输出
3. **具体现象** — 做了哪一步、报错文案或截图

## 说明与许可

本项目是个人维护的独立开源工具（与 T3 Code 官方无关），采用 [MIT 许可](LICENSE)。工具默认保留同版本原版备份并提供回滚保护，日常重要工作前仍建议顺手备份 `~/.t3`；如只想先尝鲜，也可以先选 `theme-only` 或用 `node cli.cjs build` 试构建。

- 部分界面定位参考了 [T3 Code](https://github.com/pingdotgg/t3code)（[许可](licenses/T3-Code.txt)）。
- 部分面板图标来自 [Lucide](https://github.com/lucide-icons/lucide) 与 Feather（[许可](licenses/Lucide.txt)）。
- 认可并支持 [LINUX DO 社区](https://linux.do/)。

## 版本号规范与客户端适配规则

本项目遵循语义化版本（SemVer 2.0.0），由 [lib/version.cjs](lib/version.cjs) 与 [package.json](package.json) 统一管理。当前源码版本为 **`v0.2.5`**，执行 `node cli.cjs --version` 可查看本地版本。

- **小版本（`0.x.y`，如 `v0.2.1`）**：包含自身缺陷修复、样式/跨主题调整、文档修订，以及**对 T3 Code 客户端的常规小版本适配**（仅刷新基线哈希与少量定位锚点，不改模块架构与补丁集）。
- **中版本（`0.x.0`，如 `v0.2.0`、`v0.3.0`）**：新增或重构功能模块（`PACKS` / `PRESETS` 变化）、重构外置运行时，或适配导致多补丁重写、不再兼容上一代架构的 T3 Code 大改版。
- **主版本（`x.0.0`）**：工具自身底层机制或 CLI/配置格式发生不兼容换代。
- **预览版（`vMAJOR.MINOR.PATCH-<alpha|beta|preview|rc>.<N>`）**：仅在大改版转正前的公开试测阶段使用，验证收口后转正为正式版并更新 GitHub `Latest`；已公开的标签与发行包不原地覆写，入口下载链接固定指向 `/releases/latest`。
- 工具版本号与所适配的官方 T3 Code 基线版本（`0.1.15`）相互独立。只支持当前最新正式版，旧版本不保证；T3 Code `0.1.13` 请用 [`v0.2.2`](https://github.com/Barometer-2002/t3code-enhancer/releases/tag/v0.2.2)。

### 更新记录

- **`v0.2.5`** — 恢复回复末尾的整轮文件改动汇总卡。在「已更改的文件」中点击文件名可在正文位置查看 Diff，点击行尾徽标可跳到第一处增删。ChatGPT App 主题的工作耗时文字对齐下一行工具图标。

[历史更新记录](docs/MAINTAINER_WORKFLOW.md#历史更新记录)。

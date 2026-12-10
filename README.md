<p align="center">
  <img src="assets/icon.svg" width="64" height="64" alt="">
</p>

<h1 align="center">t3code-enhancer</h1>

<p align="center">给 T3 Code 加上 ChatGPT App 风格、对话内 Diff 和浮窗工作区。</p>

<p align="center">
  <a href="https://github.com/Barometer-2002/t3code-enhancer/releases/latest"><strong>下载正式版</strong></a> ·
  <a href="#安装与使用教程">安装教程</a> ·
  <a href="#文档导航">模块文档</a>
</p>

<p align="center">
  源码 <code>v0.2.5</code> · 适配 <a href="https://github.com/pingdotgg/t3code/releases/tag/v0.1.15">T3 Code 0.1.15</a> · Node.js 20+
</p>

![ChatGPT App 浅色主题下展开的行内 Diff 与回复末尾的整轮改动卡](assets/showcase/review.png)

*T3 Code `0.1.15` 隔离实例。上方是一次文件编辑的行内 Diff，下方是整轮改动汇总。*

## 核心体验

**在对话里审改动。** 同一个文件的连续编辑会收在一起。展开回复末尾的改动卡，可以逐个打开本轮 Diff。在「已更改的文件」中点行尾徽标，可直接定位第一处增删，文件树保持可见。 [时间线](docs/modules/timeline.md) · [文件侧栏](docs/modules/files-explorer.md)

**边聊边用终端和浏览器。** 将工作区标签向下拖成浮窗，拖回标签栏即可归位。按 `Alt+S` 可交换对话和工作区的位置。 [浮窗与标签页](docs/modules/floating-panels.md)

**从输入框加附件、换模型、看额度。** 点 `+` 搜索并附加文件或其他上下文，在底栏调整模型和思考深度。`5h/7d` 剩余额度与实时 `tok/s` 同时可见。 [输入框与统计](docs/modules/usage-rings.md)

**按自己的习惯装。** 可以只换明暗主题、只关遥测，也可以让 T3 Code 关窗后留在托盘继续跑任务。 [主题](docs/modules/theme.md) · [隐私](docs/modules/privacy.md) · [系统托盘](docs/modules/desktop-tray.md)

### 实机演示

以下动图录自 T3 Code `0.1.12`。

[明暗主题](assets/showcase/theme.gif) · [输入框与额度](assets/showcase/composer.gif) · [对话与 Diff](assets/showcase/chat.gif) · [启动台与浮窗](assets/showcase/workspace.gif)

## 安装与使用教程

先运行 `node --version`，确认有 Node.js 20 或以上。到[发行页](https://github.com/Barometer-2002/t3code-enhancer/releases)选与你的 T3 Code 版本匹配的 ZIP，解压后直接运行安装器。功能补丁在本机应用，安装器会备份原版。

[Windows](#windows) · [Linux](#linux) · [macOS](#macos) · [选择安装方案](#选择安装方案) · [升级与还原](#日常升级修复与还原)

### Windows

1. 退出 T3 Code。右下角仍有托盘图标时，右键选择「退出 T3 Code」。
2. 双击 `install.cmd`。直接回车安装完整版，或按菜单选择方案。
3. 安装完成后重新打开 T3 Code。

### Linux

**AppImage（x86_64）**。先下载官方 [T3 Code AppImage](https://github.com/pingdotgg/t3code/releases/tag/v0.1.15)，将下面的路径换成实际下载的文件。最后一行启动增强版。

```bash
chmod +x install.sh
./install.sh install --appimage ~/Downloads/T3-Code-0.1.15-x86_64.AppImage
"${XDG_DATA_HOME:-$HOME/.local/share}/t3code-enhancer/launch.sh"
```

**`.deb` 或解压版**。退出 T3 Code，在增强包目录运行 `chmod +x install.sh` 和 `./install.sh`。自定义安装路径可用 [`--asar`](docs/MAINTAINER_WORKFLOW.md#高级命令行选项)。

### macOS

在增强包目录运行。安装器会在 `~/Applications` 创建独立的 `T3 Code Enhancer.app`。

```bash
chmod +x install.sh
./install.sh install --app "/Applications/T3 Code (Beta).app"
open "$HOME/Applications/T3 Code Enhancer.app"
```

Linux AppImage 和 macOS 增强副本默认使用独立数据目录。如果想接着使用官方版的会话，安装时加 `--shared-data`，两版交替运行。安装会为共用设置启用 ChatGPT App 主题，卸载时恢复原主题。

### 选择安装方案

| 菜单 | 适合什么需求 |
| --- | --- |
| `1` `full` | 全部增强，包括工作区浮窗和后台托盘。交互菜单按回车即选此项 |
| `2` `chat-lite` | 需要主题、去遥测、输入框和对话增强，保留原有工作区和窗口关闭方式 |
| `3` `clean` | 只装主题和去遥测 |
| `4` `privacy-only` | 只关闭遥测 |
| `5` `theme-only` | 只换主题，可在客户端打开时安装 |
| `6` 自定义 | 自由选择模块 |

命令行可用 `--preset` 指定方案，例如 `node cli.cjs install --preset clean`。AppImage 和 macOS 安装命令同样接受该选项。

### 日常升级、修复与还原

- **增强包更新了。** 解压新版，退出客户端，双击 `repair.cmd` 或运行 `./install.sh repair`，会沿用上次安装方案。
- **T3 Code 更新了。** 先用 `status.cmd` 或 `./install.sh status` 查看兼容状态，再退出客户端并修复。
- **想恢复官方版。** 退出客户端后，双击 `uninstall.cmd` 或运行 `./install.sh uninstall`。要保留主题时加 `--keep-theme`。

## 快捷键与高频操作

| 操作 | 快捷方式 |
| --- | --- |
| 主对话与工作区换边 | `Alt+S`（macOS 为 `Option+S`），或点击右上角 `⇄` |
| 在当前项目新开对话 | 按住 `Shift` 点击侧栏「新聊天」 |
| 用键盘添加上下文 | 在 `+` 菜单中用 `↑` / `↓` 移动，`Shift+Enter` 连续附加，`Enter` 附加并关闭。`Esc` 先清空查询，再关闭菜单 |
| 从新标签页打开面板 | 无输入框聚焦时按 `B` 浏览器、`T` 终端、`F` 文件、`D` Diff、`M` 设备、`S` 侧栏对话、`P` PR、`L` 关联项 |
| 拆出或归位浮窗 | 将标签向下拖离标签栏，松手后成为浮窗。拖回标签栏可归位 |
| 从托盘唤回窗口 | Windows/Linux 单击托盘图标。右键可切换点击关闭按钮时的行为 |

## AI 一键安装与主题定制

```text
帮我安装 https://github.com/Barometer-2002/t3code-enhancer 。阅读安装教程，运行 `node cli.cjs status` 检查环境，再按我的需求选择安装方案。安装功能补丁前，提醒我退出 T3 Code 和托盘进程。
```

只想修改配色、字体或圆角时，可用[主题定制提示词](docs/modules/theme.md#用-ai-定制主题)。

## CLI 命令参考

| 命令 | 用途 |
| --- | --- |
| `node cli.cjs status` | 查看客户端版本、备份状态和已安装模块 |
| `node cli.cjs install --packs theme,composer,chat` | 自选主题、输入框和对话模块 |
| `node cli.cjs build ./t3-check.asar` | 在副本上试构建 |
| `node cli.cjs --version` 或 `node cli.cjs --help` | 查看版本或帮助 |

更多参数、平台选项和补丁联动规则见[高级命令行选项](docs/MAINTAINER_WORKFLOW.md#高级命令行选项)。

## 常见问题与排查

- **关了窗口仍提示 T3 Code 在运行。** 点击 `×` 可能只隐藏了窗口。右键托盘图标并选择「退出 T3 Code」，再重试。若希望点击 `×` 直接退出，可在托盘菜单关闭「关闭窗口时最小化到托盘」。
- **上游更新后还能用吗？** 先运行 `node cli.cjs status`。`verified` 可直接修复，`auto-adapted` 可先试构建，再复查关键交互。`incompatible` 会中止补丁安装，此时可以先用 `node cli.cjs install --theme-only`。
- **状态页显示持锁、跳过桌面补丁或端口占用。** 见[安装与修复排查](docs/MAINTAINER_WORKFLOW.md#安装与修复排查)。
- **底栏速度和令牌如何计算？** `tok/s` 按模型活跃输出时间计算。上游没有提供细分数据时，对应统计显示 `—`。 [统计口径](docs/modules/usage-rings.md#26-上下文与实时速度)

### 问题反馈模板

到 [GitHub Issues](https://github.com/Barometer-2002/t3code-enhancer/issues) 反馈时，请附上以下信息。

1. 操作系统、T3 Code 版本和 `node cli.cjs --version` 输出。
2. `node cli.cjs status` 输出。
3. 触发问题的步骤、报错原文或截图。

## 文档导航

[架构与补丁映射](docs/ARCHITECTURE.md) · [维护与升级](docs/MAINTAINER_WORKFLOW.md) · [开发约束](AGENTS.md)

| 模块 | 文档 |
| --- | --- |
| 外观与隐私 | [主题](docs/modules/theme.md) · [隐私和遥测](docs/modules/privacy.md) |
| 对话与文件 | [输入框与统计](docs/modules/usage-rings.md) · [时间线](docs/modules/timeline.md) · [行内 Diff](docs/modules/inline-diff.md) · [文件侧栏](docs/modules/files-explorer.md) |
| 工作区与桌面 | [侧栏搜索](docs/modules/sidebar-new-chat.md) · [新建对话](docs/modules/new-chat-layout.md) · [浮窗与标签页](docs/modules/floating-panels.md) · [系统托盘](docs/modules/desktop-tray.md) |

## 版本号规范与客户端适配规则

`node cli.cjs --version` 会分别显示增强包版本和适配的 T3 Code 版本。T3 Code `0.1.13` 可用增强包 [`v0.2.2`](https://github.com/Barometer-2002/t3code-enhancer/releases/tag/v0.2.2)。

### 更新记录

`v0.2.5` 恢复回复末尾的整轮改动卡。在「已更改的文件」中点击文件名可在正文处查看 Diff，点击行尾徽标可跳到第一处增删。ChatGPT App 主题的工作耗时文字已与下一行工具图标左对齐。

[版本适配与验收记录](docs/MAINTAINER_WORKFLOW.md#v025-本地发布候选) · [历史更新记录](docs/MAINTAINER_WORKFLOW.md#历史更新记录)

## 说明与许可

本项目是个人维护的独立开源工具，采用 [MIT 许可](LICENSE)。部分界面定位参考 [T3 Code](licenses/T3-Code.txt)，部分面板图标来自 [Lucide 与 Feather](licenses/Lucide.txt)。支持 [LINUX DO 社区](https://linux.do/)。

# t3code-enhancer

为 T3 Code 安装 ChatGPT App 风格主题，按需增强对话时间线、文件 Diff、浮窗和系统托盘，也可单独关闭遥测。

**增强包 `v0.2.5`** · 适配 [T3 Code `0.1.15`](https://github.com/pingdotgg/t3code/releases/tag/v0.1.15) · 需要 Node.js 20 或以上

[下载正式版](https://github.com/Barometer-2002/t3code-enhancer/releases/latest) · [安装教程](#安装与使用教程) · [实机演示](#实机演示) · [常见问题](#常见问题与排查) · [文档导航](#文档导航)

## 安装与使用教程

运行 `node --version` 确认 Node.js 为 20 或以上。下载与你的 T3 Code 版本匹配的[发行 ZIP](https://github.com/Barometer-2002/t3code-enhancer/releases)，解压后即可运行安装器。安装器首次修改归档前会备份原版。

[Windows](#windows) · [Linux](#linux) · [macOS](#macos) · [选择安装方案](#选择安装方案) · [升级与还原](#日常升级修复与还原)

### Windows

1. **完全退出 T3 Code**（如果右下角系统托盘里有图标，右键点击「退出」）。
2. 双击解压目录里的 **`install.cmd`**。
3. 在弹出的窗口中按菜单选择方案（直接回车即默认完整版），看到「全部安装完成」后重新打开 T3 Code。

同目录的 `status.cmd` 查看安装状态，`repair.cmd` 沿用上次方案修复，`uninstall.cmd` 恢复原版。

### Linux

#### 官方 AppImage

1. 下载官方 [T3 Code `0.1.15` AppImage](https://github.com/pingdotgg/t3code/releases/tag/v0.1.15)。
2. 在增强包解压目录运行，将 AppImage 路径替换为你下载的文件。
   ```bash
   chmod +x install.sh
   ./install.sh install --appimage ~/Downloads/T3-Code-0.1.15-x86_64.AppImage
   ```
3. 用生成的脚本启动增强版。
   ```bash
   "${XDG_DATA_HOME:-$HOME/.local/share}/t3code-enhancer/launch.sh"
   ```

AppImage 增强版默认使用独立配置目录。安装时加 `--shared-data` 可共用 `~/.t3`，共用时请关闭另一版客户端。升级时运行 `./install.sh repair`，切换方案可用 `node linux.cjs install --preset <方案名>`。

#### `.deb` 或解压版

先退出 T3 Code，再在增强包解压目录运行。

```bash
chmod +x install.sh
./install.sh
```

若安装在自定义目录未能自动探测，可用 `--asar` 指定路径，详见 [CLI 参考](#cli-命令参考)。

### macOS

在增强包解压目录运行，必要时替换官方 `.app` 的路径。

```bash
chmod +x install.sh
./install.sh install --app "/Applications/T3 Code (Beta).app"
open "$HOME/Applications/T3 Code Enhancer.app"
```

安装器在 `~/Applications` 创建独立的增强版，默认使用独立数据目录。安装时加 `--shared-data` 可共用官方数据，安装时切到 ChatGPT App 主题，卸载时恢复原主题。共用数据时请关闭另一版客户端。

### 选择安装方案

交互菜单按回车选择 `full`。

| 菜单 | 安装内容 |
| --- | --- |
| `1` `full` | 主题、去遥测、输入框与额度、时间线与 Diff、工作区与托盘 |
| `2` `chat-lite` | 主题、去遥测、输入框与额度、时间线与 Diff |
| `3` `clean` | 主题和去遥测 |
| `4` `privacy-only` | 只关闭遥测 |
| `5` `theme-only` | 只换主题。已有客户端可以保持打开 |
| `6` 自定义 | 自由选择模块 |

### 日常升级、修复与还原

| 场景 | 操作 |
| --- | --- |
| 更新增强包 | 解压新版，退出 T3 Code，再运行 `repair`。安装器会沿用上次方案 |
| T3 Code 更新后 | 先运行 `status` 看兼容状态，再退出客户端并运行 `repair` |
| 恢复原版 | 退出客户端并运行 `uninstall`。要保留主题时加 `--keep-theme` |

Windows 可以双击相应的 `.cmd`。Linux 和 macOS 可以运行 `./install.sh status`、`./install.sh repair` 或 `./install.sh uninstall`。程序按客户端版本匹配备份。

## 核心体验

- 使用 ChatGPT App 明暗双模主题，统一对话、文件预览和工作区的排版。 [主题](docs/modules/theme.md)
- 通过 `+` 菜单添加上下文，在输入框查看权限、思考深度、`5h/7d` 额度和实时 `tok/s`。 [输入框与统计](docs/modules/usage-rings.md)
- 折叠连续文件操作，查看整轮变更和行内 Diff。 [对话时间线](docs/modules/timeline.md) · [行内 Diff](docs/modules/inline-diff.md)
- 将工作区标签拖成浮窗，或从新标签页用键盘打开常用面板。 [浮窗与标签页](docs/modules/floating-panels.md)
- 按需开启后台托盘和遥测关闭。 [系统托盘](docs/modules/desktop-tray.md) · [隐私和遥测](docs/modules/privacy.md)

## 实机演示

下列演示录制于 T3 Code `0.1.12`。

![T3 Code 工作区启动台与浮窗演示](assets/showcase/workspace.gif)

[明暗主题](assets/showcase/theme.gif) · [输入框与额度](assets/showcase/composer.gif) · [时间线与 Diff](assets/showcase/chat.gif)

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
| `node cli.cjs install --interactive` | 交互式安装 |
| `node cli.cjs install --preset privacy-only` | 只关闭遥测 |
| `node cli.cjs install --packs theme,composer,chat` | 自选主题、输入框和对话模块 |
| `node cli.cjs repair` | 沿用上次方案修复 |
| `node cli.cjs uninstall` | 恢复原版 |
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

增强包版本与 T3 Code 版本独立。`node cli.cjs --version` 可查看本地增强包版本和适配基线。T3 Code `0.1.13` 可用增强包 [`v0.2.2`](https://github.com/Barometer-2002/t3code-enhancer/releases/tag/v0.2.2)。

### 更新记录

`v0.2.5` 恢复回复末尾的整轮改动卡。在「已更改的文件」中点击文件名可在正文处查看 Diff，点击行尾徽标可跳到第一处增删。ChatGPT App 主题的工作耗时文字已与下一行工具图标左对齐。

[版本适配与验收记录](docs/MAINTAINER_WORKFLOW.md#v025-本地发布候选) · [历史更新记录](docs/MAINTAINER_WORKFLOW.md#历史更新记录)

## 说明与许可

本项目是个人维护的独立开源工具，采用 [MIT 许可](LICENSE)。部分界面定位参考 [T3 Code](licenses/T3-Code.txt)，部分面板图标来自 [Lucide 与 Feather](licenses/Lucide.txt)。支持 [LINUX DO 社区](https://linux.do/)。

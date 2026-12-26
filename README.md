<div align="center">

<img src="assets/icon.svg" alt="t3code-enhancer" width="64" height="64" />

# t3code-enhancer

**让 T3 Code 更接近 ChatGPT 桌面版**<br/>
更顺眼的整体界面 · 更干净的隐私去遥测 · 后台系统托盘 · 更顺手的对话与多浮窗工作区

<p align="center"><a href="https://github.com/Barometer-2002/t3code-enhancer/releases/latest"><img src="https://img.shields.io/badge/release-v0.2.9-7c3aed?style=flat-square" alt="正式发行版 v0.2.9" /></a> <a href="https://github.com/pingdotgg/t3code/releases/tag/v0.1.18"><img src="https://img.shields.io/badge/T3_Code-0.1.17-0ea5e9?style=flat-square" alt="T3 Code" /></a> <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?style=flat-square" alt="Node.js" /></a> <a href="#核心体验"><img src="https://img.shields.io/badge/dependencies-0-22c55e?style=flat-square" alt="Zero Deps" /></a> <a href="#平台支持"><img src="https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS*-64748b?style=flat-square" alt="Platforms" /></a> <a href="#说明与许可"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="License" /></a></p>

**[⬇ 下载最新正式版](https://github.com/Barometer-2002/t3code-enhancer/releases/latest)** · [实机演示](#实机演示) · [核心体验](#核心体验) · [快速开始](#快速开始) · [按需搭配](#按需搭配) · [AI 定制主题](#ai-一键安装与主题定制) · [文档导航](#文档导航)

<sub>纯本地运行 · 零外部依赖 · 自动保留原版备份，随时一键还原</sub>

</div>

## 实机演示

T3 Code `0.1.15` 原版与增强版的前后对比。先看整体界面，展开下方条目查看具体操作；点击动图可打开原图。

### 整体界面与双模主题

明暗双模 ChatGPT App 风格、分级图标线宽（`1.35–1.65px`）、侧栏与新建页重构。[主题详情](docs/modules/theme.md)

<p align="center">
  <a href="assets/showcase/theme.gif"><img src="assets/showcase/theme.gif" alt="ChatGPT App 风格主题与整体界面展示" width="960" /></a>
</p>

<details>
<summary><strong>输入框与模型</strong></summary>

`+` 附件菜单、常驻权限、思考深度滑块与速度档位。[模块详情](docs/modules/usage-rings.md)

<p align="center">
  <a href="assets/showcase/composer.gif"><img src="assets/showcase/composer.gif" alt="输入框与模型面板增强展示" width="960" /></a>
</p>

</details>

<details>
<summary><strong>额度与实时统计</strong></summary>

`5h/7d` 双环、上下文占用、流式 `tok/s`、悬停统计与机器负载三环。[模块详情](docs/modules/usage-rings.md)

<p align="center">
  <a href="assets/showcase/usage.gif"><img src="assets/showcase/usage.gif" alt="原版与增强版的额度、上下文和实时统计对比" width="960" /></a>
</p>

</details>

<details>
<summary><strong>时间线与行内 Diff</strong></summary>

同文件折叠去重、红绿行内 Diff 与整轮文件改动卡。[时间线详情](docs/modules/timeline.md)

<p align="center">
  <a href="assets/showcase/chat.gif"><img src="assets/showcase/chat.gif" alt="对话时间线与 Diff 视图展示" width="960" /></a>
</p>

</details>

<details>
<summary><strong>文件侧栏与差异</strong></summary>

所有更改、已更改的文件与所有文件分层；单击临时预览、双击保留，顶部可切换变更、渲染预览与源码。[模块详情](docs/modules/files-explorer.md)

<p align="center">
  <a href="assets/showcase/files.gif"><img src="assets/showcase/files.gif" alt="原版文件树与增强版三段文件栏对比" width="960" /></a>
</p>

</details>

<details>
<summary><strong>工作区与多浮窗</strong></summary>

空白页单键启动、标签拖出浮窗与 `Alt+S` 左右互换。动图上下对照原版和增强版。[模块详情](docs/modules/floating-panels.md)

<p align="center">
  <a href="assets/showcase/workspace.gif"><img src="assets/showcase/workspace.gif" alt="工作区与浮窗增强展示" width="960" /></a>
</p>

</details>

<details>
<summary><strong>隐私状态说明</strong></summary>

设置页直接说明增强版的遥测状态。[拦截范围与验证方式](docs/modules/privacy.md)

<p align="center">
  <a href="assets/showcase/privacy.gif"><img src="assets/showcase/privacy.gif" alt="原版与增强版设置页的数据说明对比" width="960" /></a>
</p>

</details>

<details>
<summary>录制环境与验收范围</summary>

画面来自独立运行的真实 T3 前端，两边使用相同项目、操作和中文演示内容。账号、额度和模型回复由本地演示服务提供，`tok/s` 仅用于展示统计界面，不代表真实模型性能。

开发者可在 Windows 上运行 `npm run test:e2e`，从本机原版归档构建独立测试实例，复查主题切换、启动台及浮窗交互。运行条件和截图方式见[浏览器测试说明](docs/ARCHITECTURE.md#独立浏览器测试windows)。

原生系统托盘的关闭、唤回与退出行为见[托盘模块](docs/modules/desktop-tray.md)。浏览器动图不涵盖原生桌面能力。重录命令与环境要求见[维护说明](docs/MAINTAINER_WORKFLOW.md#功能动图录制)。

</details>

## 核心体验

每一项增强均可按模块自由开关，不修改对话记录、项目代码与 AI 核心逻辑：

| 体验模块 | 带来什么变化 | 详情 |
| --- | --- | --- |
| **ChatGPT App 双模主题与布局** | 明暗双模主题自动激活、浅灰侧栏与卡片化主画布、侧栏常驻搜索与独立「新聊天」、顺手的新建对话吸底布局 | [详情](docs/modules/theme.md) |
| **全局视觉效果优化** | 按渲染尺寸分级的图标线宽（`1.35 / 1.5 / 1.55 / 1.65px`，对齐 Codex 有效笔画）、正文/代码/时间线排版与间距对齐、圆角表单与胶囊工具栏、文件预览/浏览器/终端与状态卡质感统一 | [详情](docs/modules/theme.md#设计规范) |
| **右下角后台系统托盘** | 点 `×` 隐藏到托盘不中断长任务，单击立刻唤回，右键随时切换「直接退出」或彻底关闭 | [详情](docs/modules/desktop-tray.md) |
| **全链路隐私与去遥测** | 关闭匿名上报、停止读取本机 Claude / Codex 账号文件，并在桌面端拦截遥测域名 | [说明](docs/modules/privacy.md) |
| **输入框、模型与实时统计** | 圆形 `+` 菜单快速附加 7 类上下文、常驻权限、思考深度滑块（支持时可从 Ultra 拉到 `∞` 开启 Persistent）、独立的 Ultracode 开关、Standard / Fast / Ultrafast 速度档位、`5h/7d` 双环额度、机器负载三环与底栏估算速度 `≈ tok/s`、多账号时图标带官方首字母角标（如 `BA`） | [详情](docs/modules/usage-rings.md) |
| **Usage 账号额度** | Limits 标签先显示各供应商的推荐账号摘要，再逐账号列出额度和重置时间，可展开原版视图使用重置券 | [详情](docs/modules/usage-by-account.md) |
| **对话时间线与行内 Diff** | 同文件连续读写自动折叠去重，对话内点击直出红绿语法高亮 Diff，文件栏升级为三段变更视图 | [详情](docs/modules/timeline.md) |
| **工作区启动台与多浮窗** | 侧栏常驻搜索与最近搜索历史、新标签页搜索栏与单键启动、标签拖出变可缩放浮窗、全屏主对话状态胶囊、`Alt+S` 一键左右互换 | [详情](docs/modules/floating-panels.md) |

## 快速开始

准备 **Node.js 20+**，前往 **[最新正式版下载页（Releases Latest）](https://github.com/Barometer-2002/t3code-enhancer/releases/latest)** 下载压缩包并解压（无需 `npm install`，历史版本见 [全部 Releases](https://github.com/Barometer-2002/t3code-enhancer/releases)）：

**Windows**
1. 退出 T3 Code（若在托盘运行，右键右下角图标点击退出）。
2. 双击 **`install.cmd`**，直接回车安装默认完整版（或按菜单编号自由选择）。
3. 重新启动 T3 Code；随时可双击 **`uninstall.cmd`** 一键还原原版。

**Linux / macOS**
```bash
chmod +x install.sh
./install.sh
```

> Linux AppImage 与 macOS 独立副本的完整步骤见 **[安装与使用教程](#安装与使用教程)**。

## 按需搭配

不想全装？可以在交互菜单里挑选，或通过 `--preset` 一步指定：

| 预设 | 适合谁 | 包含内容 |
| --- | --- | --- |
| `full`（默认） | 想要完整体验 | 主题 + 去遥测 + 输入框/额度 + 时间线/Diff + 布局/浮窗/托盘 |
| `chat-lite` | 喜欢官方原本布局 | 主题 + 去遥测 + 输入框/额度 + 时间线/Diff |
| `clean` | 只要颜值和隐私 | 主题 + 去遥测（零交互改动） |
| `privacy-only` | 只要去遥测 | 100% 保留官方界面，仅关闭遥测 |
| `theme-only` | 只想换个皮肤 | 仅安装外观主题，无需重启 T3 Code |

```bash
node cli.cjs install --preset clean                   # 只要主题 + 去遥测
node cli.cjs install --preset full --no-desktop-tray  # 完整版，但不要托盘最小化
node cli.cjs uninstall                                # 一键还原官方原版
```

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

## 平台支持

- **Windows（官方桌面版）** — ✅ 已实测，安装前自动保留原版备份。
- **Linux x86_64（AppImage / `.deb` / 解包版）** — 早期版本实测过，`0.1.15` 仅构建测试；AppImage 默认独立目录运行、互不干扰。
- **macOS（官方 `.app`）** — `0.1.12` 时在 Apple Silicon 实测过，`0.1.15` 仅构建测试（默认生成独立副本，不动官方原版）；Intel Mac 尚待反馈。

## 文档导航

按需渐进阅读，从 3 分钟上手到安全审计各取所需：

- **[安装与使用教程](#安装与使用教程)** — 分平台安装步骤、日常升级、修复与一键还原
- **[功能详解](#模块文档)** — 各模块的功能行为、实现结构、升级锚点与测试映射
- **[功能验收表](docs/MAINTAINER_WORKFLOW.md#验收记录索引)** — 按实际操作列出功能、验证依据和待验场景
- **[隐私与安全说明](docs/modules/privacy.md)** — 修改范围边界、5 层去遥测明细、明文代码审计与备份机制
- **[CLI 命令参考](#命令行选项)** — 全部子命令、选项参数与模块联动组
- **[常见问题与排查](#常见问题)** — 按现象直给解法（托盘、统计口径、升级兼容）
- **[设计规范](docs/modules/theme.md#设计规范)** — Codex 桌面版视觉基准、色阶/字号/间距/图标线宽与偏差登记
- **[文档索引与维护规则](docs/MAINTAINER_WORKFLOW.md#文档维护)** — 全部文档的分工与更新约定
- **[升级适配规范](docs/MAINTAINER_WORKFLOW.md#上游升级适配)** — T3 Code 新版本适配的硬性流程与验收清单
- **[架构蓝图](docs/ARCHITECTURE.md)** · **[开发者指南](AGENTS.md)** — 内部架构、补丁映射与维护约定

### 模块文档

- 外观与隐私：[主题](docs/modules/theme.md) · [隐私和遥测](docs/modules/privacy.md)
- 对话与文件：[输入框与统计](docs/modules/usage-rings.md) · [Usage 账号额度](docs/modules/usage-by-account.md) · [时间线](docs/modules/timeline.md) · [行内 Diff](docs/modules/inline-diff.md) · [文件侧栏](docs/modules/files-explorer.md)
- 工作区与桌面：[侧栏搜索](docs/modules/sidebar-new-chat.md) · [新建对话](docs/modules/new-chat-layout.md) · [浮窗与标签页](docs/modules/floating-panels.md) · [系统托盘](docs/modules/desktop-tray.md)

## 说明与许可

本项目是个人维护的独立开源工具（与 T3 Code 官方无关），采用 [MIT 许可](LICENSE)。工具默认保留同版本原版备份并提供回滚保护，日常重要工作前仍建议顺手备份 `~/.t3`；如只想先尝鲜，也可以先选 `theme-only` 或用 `node cli.cjs build ./t3-check.asar` 试构建。

- 部分界面定位参考了 [T3 Code](https://github.com/pingdotgg/t3code)（[许可](licenses/T3-Code.txt)）。
- 部分面板图标来自 [Lucide](https://github.com/lucide-icons/lucide) 与 Feather（[许可](licenses/Lucide.txt)）。
- 认可并支持 [LINUX DO 社区](https://linux.do/)。

## 版本号规范与客户端适配规则

本项目遵循语义化版本（SemVer 2.0.0），由 [lib/version.cjs](lib/version.cjs) 与 [package.json](package.json) 统一管理。当前源码版本为 **`v0.2.9`**，执行 `node cli.cjs --version` 可查看本地版本。

- **小版本（`0.x.y`，如 `v0.2.1`）**：包含自身缺陷修复、样式/跨主题调整、文档修订，以及**对 T3 Code 客户端的常规小版本适配**（仅刷新基线哈希与少量定位锚点，不改模块架构与补丁集）。
- **中版本（`0.x.0`，如 `v0.2.0`、`v0.3.0`）**：新增或重构功能模块（`PACKS` / `PRESETS` 变化）、重构外置运行时，或适配导致多补丁重写、不再兼容上一代架构的 T3 Code 大改版。
- **主版本（`x.0.0`）**：工具自身底层机制或 CLI/配置格式发生不兼容换代。
- **预览版（`vMAJOR.MINOR.PATCH-<alpha|beta|preview|rc>.<N>`）**：仅在大改版转正前的公开试测阶段使用，验证收口后转正为正式版并更新 GitHub `Latest`；已公开的标签与发行包不原地覆写，入口下载链接固定指向 `/releases/latest`。
- 工具版本号与所适配的官方 T3 Code 基线版本（`0.1.18`）相互独立。
- **按 T3 Code 版本自动切换补丁集**：安装、修复和状态检查都会先读出归档里的 T3 Code 版本。当前基线 `0.1.18` 使用 `lib/patches`；`0.1.13` / `0.1.14` / `0.1.15` / `0.1.16` / `0.1.17` 各自使用当年适配并验证过的冻结补丁集（`lib/patchsets/<版本>/`，补丁、配套运行时和锚点解析成套保存，发布后不再修改），产物与当年发布的版本逐字节一致。`node cli.cjs status` 会显示检测到的版本和所用补丁集。不在这些版本里的 T3 Code（更新的版本、未适配的旧版本）只做跨版本自动适配尝试，门禁不过就中止，不会硬装；不支持 nightly。

## 安装与使用教程

这篇教程带你用最简单的方式装好 `t3code-enhancer`，并说明日常如何升级、修复或随时恢复到官方原版。整个过程零外部依赖，首次改动前会自动保留一份原版备份。

### 开始前准备

1. 确认已安装 **Node.js 20 或以上版本**（终端运行 `node --version` 核对）。
2. 前往 **[最新正式版下载页（Releases Latest）](https://github.com/Barometer-2002/t3code-enhancer/releases/latest)** 下载压缩包并解压到本地任意文件夹（历史版本见 [全部 Releases](https://github.com/Barometer-2002/t3code-enhancer/releases)）。

> [!TIP]
> 首次改动会自动备份原版客户端，随时可一键还原；如果平时存有重要会话，顺手备份一下 `~/.t3` 也是好习惯。

### 选择安装方案

安装时从下面 5 个方案里挑一个即可（不确定就直接回车选默认的 **`full`**）：

| 编号 / 预设 | 名称 | 适合什么情况 |
| --- | --- | --- |
| `[1]` `full`（默认） | 完整强化版 | 一步到位：主题、去遥测、输入框/额度、时间线/Diff、工作区浮窗与后台托盘 |
| `[2]` `chat-lite` | 轻量对话版 | 喜欢官方原本的分栏布局与关闭方式，只要主题、去遥测与对话增强 |
| `[3]` `clean` | 主题 + 去遥测纯净版 | 不改任何交互逻辑，只要顺眼的外观主题 + 干净的隐私防护 |
| `[4]` `privacy-only` | 纯去遥测版 | 100% 保持官方原版界面，只关闭遥测上报 |
| `[5]` `theme-only` | 纯主题版 | 只换 ChatGPT App 风格皮肤，**无需关闭 T3 Code** |

> 交互菜单还支持 `[6]` 自由多选模块，想逐项了解每个模块的变化请看 **[功能详解](#模块文档)**。

### 按你的系统完成安装

#### Windows

1. **完全退出 T3 Code**（如果右下角系统托盘里有图标，右键点击「退出」）。
2. 双击解压目录里的 **`install.cmd`**。
3. 在弹出的窗口中选择安装方案（直接回车即默认完整版），等待几秒看到「全部安装完成」。
4. 重新打开 T3 Code，效果立刻生效。

附带的三个快捷脚本（同样双击即用）：
- **`status.cmd`** — 查看当前已装模块与状态
- **`repair.cmd`** — 升级后或遇到异常时原地修复
- **`uninstall.cmd`** — 一键恢复到安装前的官方原版

#### Linux

##### 方式 A：官方 AppImage（推荐，独立运行不影响官方版）

1. 准备好官方 [T3 Code 0.1.18 AppImage](https://github.com/pingdotgg/t3code/releases/tag/v0.1.18)。
2. 在解压目录运行：
   ```bash
   chmod +x install.sh
   ./install.sh install --appimage ~/Downloads/T3-Code-0.1.18-x86_64.AppImage
   ```
3. 通过生成的快捷脚本启动增强版：
   ```bash
   "${XDG_DATA_HOME:-$HOME/.local/share}/t3code-enhancer/launch.sh"
   ```

- 默认使用独立配置目录，与官方原版互不干扰；如需共用 `~/.t3` 数据，安装时加 `--shared-data`（两者不要同时运行）。
- 后续切换方案或升级增强包时，无需再次提供 AppImage，直接运行 `./install.sh repair` 或 `node linux.cjs install --preset <方案名>` 即可。

##### 方式 B：`.deb` 或解压版

先退出 T3 Code，再在终端执行：

```bash
chmod +x install.sh
./install.sh
```

若安装在自定义目录未能自动探测，可用 `--asar` 指定路径，详见[命令行选项](#命令行选项)。

#### macOS

> [!NOTE]
> 已在 Apple Silicon（macOS 27 + T3 Code 0.1.12）实测安装、启动、托盘、升级与卸载，Intel Mac 尚未实测。安装会复制出一个独立的 `T3 Code Enhancer.app`，不会触碰你的官方原版；遇到问题欢迎按 [反馈模板](#问题反馈模板) 告知我们。

```bash
chmod +x install.sh
./install.sh install --app "/Applications/T3 Code (Beta).app"
open "$HOME/Applications/T3 Code Enhancer.app"
```

- 增强版生成在 `~/Applications/T3 Code Enhancer.app`，默认使用独立数据目录，可与官方版并存。
- 如需与官方版共用数据，安装时追加 `--shared-data`。共用设置会切到 ChatGPT App 主题（增强界面的样式都在这个主题里），卸载时恢复原主题。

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

### 常见问题

| 现象 | 处理 |
| --- | --- |
| 窗口已经关了，仍提示请先关闭 T3 Code | 开着托盘时点 `×` 只是藏到后台，进程还占着文件。右键托盘（macOS 菜单栏）图标，选「退出 T3 Code」后重新运行 |
| 想点 `×` 就直接退出 | 右键托盘图标，取消勾选「关闭窗口时最小化到托盘」，立即生效并记住。也可以安装时加 `--no-desktop-tray` |
| T3 Code 官方更新后还能用吗 | 运行 `node cli.cjs status`。「已验证」和「跨版本自动适配」可以直接 `repair`，后者可先用 `node cli.cjs build ./t3-check.asar` 试构建。「不兼容」时安装会中止，可先用 `node cli.cjs install --theme-only` 只装主题，已保存的补丁方案会保留 |
| 提示「已有 ASAR 维护命令持锁」 | 确认没有别的安装或修复进程在跑，删掉报错里列出的空锁目录（如 `.t3code-enhancer-asar.lock`），再运行 `repair` |
| Windows 提示跳过了桌面端补丁 | `--asar` 只改指定的那个归档。去掉它重新运行，`server.asar` 和 `app.asar` 会自动成对处理 |
| Windows 提示版本不一致 | 单个归档损坏时按可读归档的版本挑备份。两个归档版本不同或读不出时，先用同一版本的官方安装包恢复客户端 |
| Linux AppImage 端口被占用 | 默认端口 `3774`，换一个启动：`T3CODE_PORT=3775 "${XDG_DATA_HOME:-$HOME/.local/share}/t3code-enhancer/launch.sh"` |
| macOS 上不能用 `--asar` | 原地改包会破坏 `.app` 的签名。用 `--app` 生成独立副本 |
| 旧版 AppImage 或 macOS 副本读不到安装方案 | 用 `repair --preset <id>` 或 `repair --packs <a,b,c>` 指定 |
| 底栏 `tok/s` 怎么算，工具运行时为什么不归零 | 活跃输出的 Token 数除以活跃输出时长，不含首字等待和工具执行时间。工具停顿时保持当前均值 |
| 统计卡的累计令牌或缓存命中率显示 `—` | 部分后端只上报上下文占用和上限，没有细分字段，工具不做估算 |
| 提示 `--official` 样式可能不完整 | 它只装官方稳定层，增强组件会缺配套样式。建议只和 `theme-only` 或 `clean` 搭配 |

### 命令行选项

日常用交互菜单就够了。子命令有 `install`、`status`（无参默认）、`repair`、`uninstall`（别名 `restore`）、`build <输出.asar>`（在副本上试构建，不改当前安装）、`version`（`-v`）和 `help`（`-h`），`install`、`status`、`repair`、`uninstall`、`build` 前也可以加 `--`。

<details>
<summary>展开全部选项与联动组</summary>

| 选项 | 适用命令 | 作用 |
| --- | --- | --- |
| `--interactive` | `install` | 打开交互选择菜单 |
| `--preset <id>` | `install` / `repair` / `build` | 见[安装方案](#选择安装方案)，与 `--packs` 互斥 |
| `--packs <a,b,c>` | `install` / `repair` / `build` | 从 `theme`、`privacy`、`composer`、`chat`、`workspace` 中选择，与 `--preset`、`--theme-only` 互斥 |
| `--official` | `install` / `repair` | 主题只装 Layer 1 官方稳定层 |
| `--theme-only` | `install` / `repair` / `uninstall` | 仅操作主题 |
| `--patch-only` | `install` / `repair` | 仅操作代码补丁。`repair` 沿用原模块和排除项，可用 `--preset` 或 `--packs` 改选 |
| `--no-<patch-id>` | `install` / `repair` / `build` | 排除指定补丁，例如 `--no-desktop-tray` |
| `--asar <path>` | Windows / Linux 解包版 | 指定 `server.asar` 或 `app.asar`，等同环境变量 `T3CODE_ASAR` |
| `--appimage <path>` | Linux | 指定官方 AppImage |
| `--app <path>` | macOS | 指定官方 `.app`，默认 `/Applications/T3 Code (Beta).app` |
| `--shared-data` | Linux / macOS | 与官方版共用 `~/.t3`，安装时启用 ChatGPT App 主题，卸载时恢复原主题。两版不要同时运行 |
| `--keep-theme` | `uninstall` | 撤回代码补丁并保留主题 |
| `--purge-backup` | `uninstall` | 还原后删除 `.before-t3code-enhancer` 备份 |
| `--purge-profile` | Linux / macOS `uninstall` | 一并删除增强版的独立配置目录 |

以下四组补丁联动，排除任一项就排除整组。其余补丁可以单独排除。

- 隐私：`no-telemetry`、`no-telemetry-relay`、`no-telemetry-client`、`no-telemetry-ui`、`no-telemetry-desktop`
- 时间线：`timeline-collapse`、`timeline-collapse-summary`
- Diff：`inline-file-diff`、`inline-file-diff-side-reveal`
- 浮窗：`workspace-floating-panels`、`workspace-floating-tab-bar`、`workspace-floating-preview-toolbar`、`workspace-floating-preview-responsive`、`workspace-floating-mini-player`、`workspace-floating-preview-surface`、`workspace-floating-preview-store`

</details>

### 问题反馈模板

到 [GitHub Issues](https://github.com/Barometer-2002/t3code-enhancer/issues) 反馈时，请附上以下信息。

1. 操作系统、T3 Code 版本和 `node cli.cjs --version` 输出。
2. `node cli.cjs status` 输出。
3. 触发问题的步骤、报错原文或截图。

## 快捷键与高频操作

| 操作 | 快捷方式 |
| --- | --- |
| 主对话与工作区换边 | `Alt+S`（macOS 为 `Option+S`），或点击右上角 `⇄` |
| 在当前项目新开对话 | 按住 `Shift` 点击侧栏「新聊天」 |
| 用键盘添加上下文 | 在 `+` 菜单中用 `↑` / `↓` 移动，`Shift+Enter` 连续附加，`Enter` 附加并关闭。`Esc` 先清空查询，再关闭菜单 |
| 从新标签页打开面板 | 无输入框聚焦时按 `B` 浏览器、`T` 终端、`F` 文件、`D` Diff、`M` 设备、`S` 侧栏对话、`P` PR、`L` 关联项 |
| 拆出或归位浮窗 | 将标签向下拖离标签栏，松手后成为浮窗。拖回标签栏可归位 |
| 从托盘唤回窗口 | Windows/Linux 单击托盘图标。右键可切换点击关闭按钮时的行为 |

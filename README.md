<div align="center">

<img src="assets/icon.svg" alt="t3code-enhancer" width="64" height="64" />

# t3code-enhancer

**让 T3 Code 更接近 ChatGPT 桌面版**<br/>
更顺眼的整体界面 · 更干净的隐私去遥测 · 后台系统托盘 · 更顺手的对话与多浮窗工作区

<p align="center"><a href="https://github.com/Barometer-2002/t3code-enhancer/releases/latest"><img src="https://img.shields.io/badge/version-v0.2.4-7c3aed?style=flat-square" alt="Version" /></a> <a href="https://github.com/pingdotgg/t3code/releases/tag/v0.1.15"><img src="https://img.shields.io/badge/T3_Code-0.1.15-0ea5e9?style=flat-square" alt="T3 Code" /></a> <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?style=flat-square" alt="Node.js" /></a> <a href="#核心体验"><img src="https://img.shields.io/badge/dependencies-0-22c55e?style=flat-square" alt="Zero Deps" /></a> <a href="#平台支持"><img src="https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS*-64748b?style=flat-square" alt="Platforms" /></a> <a href="#说明与许可"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="License" /></a></p>

**[⬇ 下载最新正式版](https://github.com/Barometer-2002/t3code-enhancer/releases/latest)** · [实机演示](#实机演示) · [核心体验](#核心体验) · [安装与使用教程](#安装与使用教程) · [选择安装方案](#选择安装方案) · [AI 定制主题](#ai-一键安装与主题定制) · [文档导航](#文档导航)

<sub>纯本地运行 · 零外部依赖 · 自动保留原版备份，随时一键还原</sub>

</div>

## 实机演示

开发者可在 Windows 上运行 `npm run test:e2e`，从本机原版归档构建独立测试实例，复查主题切换、启动台及浮窗交互。运行条件和截图方式见[浏览器测试说明](docs/ARCHITECTURE.md#独立浏览器测试windows)。

以下动图录制于 T3 Code `0.1.12` 客户端（点击图片可放大查看）：

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>整体界面重塑与双模主题</strong><br/>
      <sub>明暗双模 ChatGPT App 风格、分级图标线宽（<code>1.35–1.65px</code>）与侧栏/新建页重构 · <a href="docs/modules/theme.md">详情</a></sub><br/><br/>
      <img src="assets/showcase/theme.gif" alt="ChatGPT App 风格主题与整体界面展示" width="100%" />
    </td>
    <td width="50%" valign="top">
      <strong>输入框、模型面板与双环额度</strong><br/>
      <sub><code>+</code> 附件菜单、思考深度滑块、<code>5h/7d</code> 双环与实时 <code>tok/s</code> · <a href="docs/modules/usage-rings.md">详情</a></sub><br/><br/>
      <img src="assets/showcase/composer.gif" alt="输入框与模型面板增强展示" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>工作区启动台、多浮窗与左右互换</strong><br/>
      <sub>空白页单键启动、标签拖出浮窗、<code>Alt+S</code> 左右互换 · <a href="docs/modules/floating-panels.md">详情</a></sub><br/><br/>
      <img src="assets/showcase/workspace.gif" alt="工作区与浮窗增强展示" width="100%" />
    </td>
    <td width="50%" valign="top">
      <strong>对话时间线、行内 Diff 与文件栏</strong><br/>
      <sub>同文件折叠去重、红绿行内 Diff、三段变更文件视图 · <a href="docs/modules/timeline.md">详情</a></sub><br/><br/>
      <img src="assets/showcase/chat.gif" alt="对话时间线与 Diff 视图展示" width="100%" />
    </td>
  </tr>
</table>

## 核心体验

每一项增强均可按模块自由开关，不修改对话记录、项目代码与 AI 核心逻辑：

| 体验模块 | 带来什么变化 | 详情 |
| --- | --- | --- |
| **ChatGPT App 双模主题与布局** | 明暗双模主题自动激活、浅灰侧栏与卡片化主画布、侧栏常驻搜索与独立「新聊天」、顺手的新建对话吸底布局 | [详情](docs/modules/theme.md) |
| **全局视觉效果优化** | 按渲染尺寸分级的图标线宽（`1.35 / 1.5 / 1.55 / 1.65px`，对齐 Codex 有效笔画）、正文/代码/时间线排版与间距对齐、圆角表单与胶囊工具栏、文件预览/浏览器/终端与状态卡质感统一 | [详情](docs/modules/theme.md) |
| **右下角后台系统托盘** | 点 `×` 隐藏到托盘不中断长任务，单击立刻唤回，右键随时切换「直接退出」或彻底关闭 | [详情](docs/modules/desktop-tray.md) |
| **全链路隐私与去遥测** | 关闭匿名上报、停止读取本机 Claude / Codex 账号文件，并在桌面端拦截遥测域名 | [说明](docs/modules/privacy.md) |
| **输入框、模型与实时统计** | 圆形 `+` 菜单快速附加 7 类上下文、常驻权限、思考深度滑块（最高档星空流光）、Standard / Fast / Ultrafast 速度档位与 Ultracode 开关、`5h/7d` 双环额度、机器负载三环与底栏实时 `tok/s` | [详情](docs/modules/usage-rings.md) |
| **对话时间线与行内 Diff** | 同文件连续读写自动折叠去重，对话内点击直出红绿语法高亮 Diff，文件栏升级为三段变更视图 | [详情](docs/modules/timeline.md) |
| **工作区启动台与多浮窗** | 侧栏常驻搜索与最近搜索历史、新标签页搜索栏与单键启动、标签拖出变可缩放浮窗、全屏主对话状态胶囊、`Alt+S` 一键左右互换 | [详情](docs/modules/floating-panels.md) |

## 安装与使用教程

### 开始前准备

1. 确认已安装 **Node.js 20 或以上版本**（终端运行 `node --version` 核对）。解压后可直接使用，无需 `npm install`。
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

> 交互菜单还支持 `[6]` 自由多选模块，想逐项了解每个模块的变化请看 [模块详情](#文档导航)。

### Windows

1. **完全退出 T3 Code**（如果右下角系统托盘里有图标，右键点击「退出」）。
2. 双击解压目录里的 **`install.cmd`**。
3. 在弹出的窗口中按菜单选择方案（直接回车即默认完整版），等待几秒看到「全部安装完成」。
4. 重新打开 T3 Code，效果立刻生效。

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

- **Windows（官方桌面版）** — `0.1.15` 的原版双档构建与隔离浏览器已验证，安装前自动保留原版备份。
- **Linux x86_64（AppImage / `.deb` / 解包版）** — 早期版本实测过，`0.1.15` 仅构建测试；AppImage 默认独立目录运行、互不干扰。
- **macOS（官方 `.app`）** — `0.1.12` 时在 Apple Silicon 实测过，`0.1.15` 覆盖合并归档构建与事务测试（默认生成独立副本）；Intel Mac 尚待反馈。

## 快捷键与高频操作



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

## 文档导航

- [架构](docs/ARCHITECTURE.md)
- [维护与升级](docs/MAINTAINER_WORKFLOW.md)
- [开发约束](AGENTS.md)

| 模块 | 文档 | Pack | 原子补丁 | 外置运行时 |
| --- | --- | --- | --- | --- |
| 主题 | [theme.md](docs/modules/theme.md) | `theme` | — | — |
| 隐私与去遥测 | [privacy.md](docs/modules/privacy.md) | `privacy` | 5 | — |
| 输入框、模型面板与实时统计 | [usage-rings.md](docs/modules/usage-rings.md) | `composer` | 1 | `usage-rings-ui.mjs` |
| 对话时间线 | [timeline.md](docs/modules/timeline.md) | `chat` | 2 | `timeline-ui.mjs` |
| 行内 Diff 与侧栏定位 | [inline-diff.md](docs/modules/inline-diff.md) | `chat` | 3 | `inline-diff-ui.mjs` |
| 文件侧栏三段视图 | [files-explorer.md](docs/modules/files-explorer.md) | `chat` | 1 | `files-explorer-ui.mjs` |
| 侧栏搜索与新聊天 | [sidebar-new-chat.md](docs/modules/sidebar-new-chat.md) | `workspace` | 1 | — |
| 新建对话页布局 | [new-chat-layout.md](docs/modules/new-chat-layout.md) | `workspace` | 1 | — |
| 工作区浮窗与标签页 | [floating-panels.md](docs/modules/floating-panels.md) | `workspace` | 6 | `floating-panels-ui.mjs`、`tab-bar-ui.mjs` |
| 桌面系统托盘 | [desktop-tray.md](docs/modules/desktop-tray.md) | `workspace` | 1 + macOS 独立模式 | — |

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
- **`v0.2.4`** — 适配 T3 Code `0.1.15`：
  - 统一弹层卡片样式，供应商可拖动排序，Ultracode 改为独立开关，顶部栏压缩，启动台改版；
  - 刷新 19 项服务端/前端补丁与 2 项桌面主进程补丁的 `0.1.15` 基线哈希与语义指纹，不再保证旧版本；
  - 适配 `gt-react` 编译态 i18n Hook、浮动面板属性转发、分包解析与 `issuePresentation` 合并 chunk；
  - 修复时间线与侧栏注入函数的局部变量遮蔽，避免 `useI18n` 被同名局部变量覆盖；
  - 修复侧栏「新聊天」图标在 `0.1.14` 结构下误匹配的问题，并保留宿主新增的「最近搜索」历史菜单；
  - 新增「机器负载」三环卡片：CPU / 内存 / 磁盘与用量、上下文使用同一套环形图语言，压力升高变色、断连隐藏；
  - 补齐 0.1.14 的 Ultracode 开关、共享额度池（`pool`）与 HTTP `quotaAccounts` 窗口；
  - 主题字号改为跟随「设置 → 外观」的界面/代码字号滑块，清理小数 px 字号；侧栏草稿行、文件夹子行与折叠工具行空框按 0.1.14 新结构适配。
- **`v0.2.2`** — 速度档位与安装恢复修复：
  - **区分 Codex 速度档位（[#10](https://github.com/Barometer-2002/t3code-enhancer/issues/10)）**：模型与推理弹窗显示当前模型支持的 `Standard` / `Fast` / `Ultrafast`，可直接选择；Fast 使用实心单闪电，Ultrafast 使用紫色双闪电，弹窗提示与底栏模型按钮同步区分；只支持两档的模型继续显示两档。
  - Windows 双档恢复按当前客户端版本筛选备份，发现版本冲突时停止。仅操作主题会保留补丁安装记录。
  - Linux 和 macOS 会在归档之外保存模块方案，归档损坏后可按原选模块恢复。
  - `repair --patch-only` 沿用已选模块和排除项。
- **`v0.2.1`** — 缺陷修复与细节优化：
  - **修复点击输入框 `+` 菜单报错（[#9](https://github.com/Barometer-2002/t3code-enhancer/issues/9)）**：修正 `usage-rings`（升级至 `V36`）对 `useStore` 的解析逻辑，直接对齐宿主 `ThreadRouteView` 读取 `canAttachEnvSelector` 所用的 `useAtomValue` Hook，避免误绑定 Zustand 两参函数导致 `TypeError: e.getState is not a function`；
  - **修复高透明度主题下新建页托架透底重影**：调整 `new-chat-layout`（升级至 `V11`）与 `ChatGPT App` 主题中 `.t3e-nc-tray` 为零重叠齐平贴合输入框上沿（`margin: 0 var(--chat-composer-drawer-inset, 22px) 0`），彻底消除在 Ocean / Grove / Ember / Iris / T3 Chat 等玻璃透明输入框顶部透出 14px 托架底边的问题；
  - **文件预览路径栏左对齐**：调整 `ChatGPT App` 主题中 `[data-file-breadcrumbs]` 外边距为 `margin-inline: 0 auto`，消除路径胶囊左侧大片留白并保持右侧操作按钮靠右；
  - **新增 AI 一键安装与主题快速定制指南**：在教程中提供开箱即用的 AI 提示词，用户可直接交给 AI 完成环境引导，并基于 `themes/chatgpt-app.json` 快速生成独立可热切换的自定义配色与视觉主题；
  - **补强门禁与回归测试**：新增提交前门禁/打包/发版脚手架（`preflight` / `release:pack` / `release:publish`）、GitHub Actions 跨平台 CI，以及针对 `+` 菜单展开、权限/模型弹窗、托架零透底与文件预览路径栏左对齐的单测与独立浏览器 E2E 回归校验。
- **`v0.2.0`** — 正式转正发布（整合 `preview.1` / `preview.2` 与跨主题工作区布局修订）：
  - **官方 `0.1.13` 全面适配**：全部 19+1 项补丁升级至 `verified` 并保留 `0.1.12` 双版本兼容；跨主题（T3 Chat / Grove / Ocean / Ember / Iris / ChatGPT App）工作区、新建页图标、侧栏搜索与新聊天按钮、右侧标签栏与自适应启动台、Windows WCO 标题栏避让、暗色 Diff 与额度圈主题强调色全链路对齐；
  - **完整交互与隐私能力**：5 大模块 + 5 档预设、5 层全链路去遥测与三端后台系统托盘、三层主题架构、圆形 `+` 菜单与实时 `tok/s` 统计、同文件折叠与行内 Diff、三段文件侧栏、多浮窗与 `Alt+S` 主侧互换；
  - **跨端与升级可靠性**：6 块零混淆外置 ESM 运行时、AST 跨版本语义适配引擎与四道门禁、Apple Silicon macOS 真机修复与 Linux 自定义 `T3CODE_HOME` 完善、`.t3code-enhancer-plan.json` 方案持久化（官方覆盖升级后裸跑 `repair` 自动无损恢复）、新增 `npm run test:e2e` 独立浏览器回归测试。
  - *升级提示*：此前已安装 `v0.1.x`、`v0.2.0-preview.1` 或 `v0.2.0-preview.2` 的用户，退出 T3 Code（含托盘）后运行 `repair.cmd` 或 `node cli.cjs repair` 即可自动升级至 `v0.2.0`。
- **`v0.2.0-preview.2`（历史预览归档）** — 首次完成 T3 Code `0.1.13` 适配、macOS Apple Silicon 修复与 `.t3code-enhancer-plan.json` 覆盖升级恢复。
- **`v0.2.0-preview.1`（历史预览归档）** — 上线 5 大模块与 5 档预设、5 层去遥测、三端后台托盘、外置运行时架构与 18 组自动化验证。
- **`v0.1.1`** — 新增 macOS 基础适配、思考深度最高档动效与窄输入栏布局修复。
- **`v0.1.0`** — 首个公开版本，支持 T3 Code `0.1.11` 的 Windows 与 Linux AppImage。

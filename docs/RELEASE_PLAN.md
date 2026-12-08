# 本轮发版清单：v0.2.4（T3 Code 0.1.15）

> 只描述当前这一版。发版后清空，改写为下一版。流程见 [维护流水线](MAINTAINER_WORKFLOW.md)。

## 现状（2026-12-08）

- 公开最新版 `v0.2.2`，基线 T3 Code `0.1.13`。`0.1.14` 适配合入后又整体撤回，从未发布；`v0.2.3` 废弃不用。
- 工作分支 `feat/t3code-0.1.14-readapt`，领先 `origin/main`，未推送。
- T3 Code `0.1.15` 是上游当前正式版。本机探测：21 个补丁无失败。
- 基线已刷新为 `0.1.15`，探测结果 `verified`。
- 支持范围：只支持当前最新正式版；`0.1.13` 用户用 `v0.2.2`。
- 完整测试与隔离浏览器回归在 Windows 上通过。

## 发版前必做

- [x] 刷新各补丁 `originalHash` 与 Linux AppImage 哈希
- [x] `T3_BASELINE_VERSION` 改为 `0.1.15`
- [x] 更新 README、使用教程、`AGENTS.md`、产品规格、`package.json`、验收表
- [ ] `node scripts/preflight.cjs --full --e2e --strict-clean` 通过
- [ ] 按 [试配后人工必看清单](UPGRADE_ADAPTATION.md#人工必看清单) 在实机过一遍
- [ ] 打包、解压验包、补全发版说明

## 需要维护者确认后才执行

- [ ] 推送并合入 `main`
- [ ] `npm run release:publish -- --execute`（创建 tag 和 GitHub 草稿 Release）
- [ ] 在网页上点 Publish

## 发版说明里要如实写

- Linux / macOS 本轮只做过构建与事务测试，未实机验证。
- 验收表中标“待验”的项目。
- 时间线编辑分组在差异回退时行数可能偏差（验收表 C04）。
- 整轮文件改动汇总卡当前不渲染（验收表 C18）。

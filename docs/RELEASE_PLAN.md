# 本轮发版清单

> 只描述当前这一版。发版后清空，改写为下一版。流程见 [维护流水线](MAINTAINER_WORKFLOW.md)。

## 现状

- 最新发行版：`v0.2.4`，基线 T3 Code `0.1.15`。发行状态以 GitHub Releases 为准。
- 支持范围：只支持当前最新正式版；`0.1.13` 用户用 `v0.2.2`。

## 下一版发版前必做

- [ ] `node scripts/adapt-probe.cjs` 结果为 `verified`
- [ ] `node scripts/preflight.cjs --full --e2e --strict-clean` 通过
- [ ] 按 [试配后人工必看清单](UPGRADE_ADAPTATION.md#人工必看清单) 在实机过一遍
- [ ] 打包、解压验包、补全发版说明

## 已知问题（发版说明里如实写）

- Linux / macOS 只做过构建与事务测试，`0.1.15` 未实机验证。
- 时间线编辑分组在差异回退时行数可能偏差（验收表 C04）。
- 已恢复整轮文件改动汇总卡，发版前需在桌面核对展开与逐文件跳转（验收表 C18）。

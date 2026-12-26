"use strict";

// 冻结补丁集：T3 Code 0.1.17（取自 v0.2.8 / ac92a593a1）。
// 由 scripts/freeze-patchset.cjs 生成并带 MANIFEST.json 校验，请勿手改；适配新版本时只新增、不修改。
const path = require("node:path");

const timelineCollapse = require("./patches/timeline-collapse.cjs");
const usageRings = require("./patches/usage-rings.cjs");
const sidebarNewChat = require("./patches/sidebar-new-chat.cjs");
const newChatLayout = require("./patches/new-chat-layout.cjs");
const inlineFileDiff = require("./patches/inline-file-diff.cjs");
const filesChangesExplorer = require("./patches/files-changes-explorer.cjs");
const workspaceFloatingPanels = require("./patches/workspace-floating-panels.cjs");
const noTelemetry = require("./patches/no-telemetry.cjs");
const desktopTray = require("./patches/desktop-tray.cjs");
const usageByAccount = require("./patches/usage-by-account.cjs");
const packs = require("./packs.cjs");

const ALL_PATCHES = [
  noTelemetry, noTelemetry.relayPatch, noTelemetry.clientPatch, noTelemetry.uiPatch,
  noTelemetry.desktopPatch,
  timelineCollapse, timelineCollapse.summaryPatch, inlineFileDiff, inlineFileDiff.sideRevealPatch, usageRings, sidebarNewChat, newChatLayout, filesChangesExplorer,
  workspaceFloatingPanels, workspaceFloatingPanels.tabBarPatch, workspaceFloatingPanels.previewToolbarPatch,
  workspaceFloatingPanels.responsivePreviewPatch, workspaceFloatingPanels.miniPlayerPatch,
  workspaceFloatingPanels.previewSurfacePatch, workspaceFloatingPanels.previewStorePatch, desktopTray,
  usageByAccount,
];

const PATCH_RUNTIME_NAMES = {
  "timeline-collapse": "timeline-ui",
  "inline-file-diff": "inline-diff-ui",
  "usage-rings": "usage-rings-ui",
  "usage-by-account": "usage-by-account-ui",
  "files-changes-explorer": "files-explorer-ui",
  "workspace-floating-panels": "floating-panels-ui",
  "workspace-floating-tab-bar": "tab-bar-ui",
  "workspace-floating-preview-surface": "floating-panels-ui",
};

module.exports = {
  version: "0.1.17",
  sourceRef: "v0.2.8",
  sourceCommit: "ac92a593a1aaab2781639b86537db71a8f67aea9",
  runtimeDir: path.join(__dirname, "runtime"),
  runtimeNames: PATCH_RUNTIME_NAMES,
  groups: packs.PATCH_GROUPS ?? [],
  patches: ALL_PATCHES,
};

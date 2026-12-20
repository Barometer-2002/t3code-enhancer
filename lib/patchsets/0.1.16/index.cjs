"use strict";

// 冻结补丁集：T3 Code 0.1.16（取自 v0.2.6 / 1f8b99b48d）。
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
const packs = require("./packs.cjs");

const ALL_PATCHES = [
  noTelemetry, noTelemetry.relayPatch, noTelemetry.clientPatch, noTelemetry.uiPatch,
  noTelemetry.desktopPatch,
  timelineCollapse, timelineCollapse.summaryPatch, inlineFileDiff, inlineFileDiff.sideRevealPatch, inlineFileDiff.quietReviewToastPatch, usageRings, sidebarNewChat, newChatLayout, filesChangesExplorer,
  workspaceFloatingPanels, workspaceFloatingPanels.tabBarPatch, workspaceFloatingPanels.previewToolbarPatch,
  workspaceFloatingPanels.responsivePreviewPatch, workspaceFloatingPanels.miniPlayerPatch,
  workspaceFloatingPanels.previewSurfacePatch, workspaceFloatingPanels.previewStorePatch, desktopTray,
];

const PATCH_RUNTIME_NAMES = {
  "timeline-collapse": "timeline-ui",
  "inline-file-diff": "inline-diff-ui",
  "usage-rings": "usage-rings-ui",
  "files-changes-explorer": "files-explorer-ui",
  "workspace-floating-panels": "floating-panels-ui",
  "workspace-floating-tab-bar": "tab-bar-ui",
  "workspace-floating-preview-surface": "floating-panels-ui",
};

module.exports = {
  version: "0.1.16",
  sourceRef: "v0.2.6",
  sourceCommit: "1f8b99b48dc028907f54074b09582d87860685e8",
  runtimeDir: path.join(__dirname, "runtime"),
  runtimeNames: PATCH_RUNTIME_NAMES,
  groups: packs.PATCH_GROUPS ?? [],
  patches: ALL_PATCHES,
};

"use strict";

// 按 T3 Code 版本冻结的补丁集注册表。
//
// lib/patches + lib/runtime 永远只对应「当前基线」（T3_BASELINE_VERSION）。每个更早的、已经适配并发布过的
// T3 Code 版本，其补丁集由 scripts/freeze-patchset.cjs 原样冻结在 lib/patchsets/<版本>/ 下：补丁、配套 ESM
// 运行时和锚点解析层成套保存，发布后不再修改。引擎读到归档的 T3 Code 版本恰好等于某个冻结版本时，直接换用
// 那一套补丁（哈希、锚点、运行时都是当时验证过的），不再靠一套代码里堆跨版本兼容分支。
// 版本没有对应的冻结集（更新的版本、未适配的旧版本）时回到当前补丁集，沿用跨版本自动适配。

const fs = require("node:fs");
const path = require("node:path");

const VERSION_DIR_RE = /^\d+\.\d+\.\d+$/;
const cache = new Map();

function compareVersions(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

function listPatchSetVersions() {
  return fs.readdirSync(__dirname, { withFileTypes: true })
    .filter((e) => e.isDirectory() && VERSION_DIR_RE.test(e.name) && fs.existsSync(path.join(__dirname, e.name, "index.cjs")))
    .map((e) => e.name)
    .sort(compareVersions);
}

// 精确匹配：只有版本号完全一致才使用冻结集（nightly / 预发布版本号不匹配，走当前补丁集）。
function loadPatchSet(version) {
  if (typeof version !== "string" || !VERSION_DIR_RE.test(version)) return null;
  if (cache.has(version)) return cache.get(version);
  let set = null;
  if (fs.existsSync(path.join(__dirname, version, "index.cjs"))) {
    set = require(path.join(__dirname, version, "index.cjs"));
    // 引擎靠这个字段找到补丁自己的运行时目录与运行时名，而不是落到当前版本的 lib/runtime。
    for (const patch of set.patches) {
      patch.patchSet = { version: set.version, runtimeDir: set.runtimeDir, runtimeNames: set.runtimeNames };
    }
  }
  cache.set(version, set);
  return set;
}

function loadAllPatchSets() {
  return listPatchSetVersions().map((version) => loadPatchSet(version)).filter(Boolean);
}

// 把调用方按当前补丁清单选好的 requested，映射成冻结集里的同 id 补丁，并保持冻结集自己的应用顺序
// （同一个宿主文件上的补丁顺序会影响产物，必须和当年发布时一致）。
// 冻结集独有的补丁（当前版本已退役，例如 0.1.16 的「慢请求弹窗」屏蔽）随其所在补丁组走：
// 同组里当前仍存在的补丁全部被选中才启用，用户排除整组时一并排除。
function localizePatches(set, requested, currentIds) {
  const requestedIds = new Set(requested.map((patch) => patch.id));
  const groupOf = (id) => set.groups.find((group) => group.includes(id)) || null;
  return set.patches.filter((patch) => {
    if (requestedIds.has(patch.id)) return true;
    if (currentIds.has(patch.id)) return false; // 当前存在但没被选中：保持用户的选择
    const group = groupOf(patch.id);
    if (!group) return [...currentIds].every((id) => requestedIds.has(id));
    const mates = group.filter((id) => currentIds.has(id) && set.patches.some((p) => p.id === id));
    return mates.length > 0 && mates.every((id) => requestedIds.has(id));
  });
}

module.exports = {
  listPatchSetVersions,
  loadPatchSet,
  loadAllPatchSets,
  localizePatches,
};

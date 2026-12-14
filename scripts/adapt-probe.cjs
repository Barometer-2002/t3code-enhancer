"use strict";

// 试配探测：对原版 ASAR 做临时目录试构建，逐联动组报告 verified / auto-adapted / failed。
// 只读目标归档与备份，产物写入系统临时目录并在结束时删除。
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  ALL_PATCHES,
  applicablePatchesForArchive,
  getArchiveTargetPaths,
  getAsarPaths,
  resolvePristineBaseline,
  buildPatchedArchive,
  hasArchiveEnhancements,
} = require("../lib/engine.cjs");
const { readAsar, getAsarAppVersion } = require("../lib/asar.cjs");
const { PATCH_GROUPS } = require("../lib/packs.cjs");
const { ENHANCER_VERSION, T3_BASELINE_VERSION } = require("../lib/version.cjs");

function groupPatches(patches) {
  const left = new Map(patches.map((patch) => [patch.id, patch]));
  const units = [];
  for (const ids of [...PATCH_GROUPS.map((group) => [...group]), ...patches.map((patch) => [patch.id])]) {
    const unit = ids.filter((id) => left.has(id)).map((id) => left.get(id));
    for (const patch of unit) left.delete(patch.id);
    if (unit.length) units.push(unit);
  }
  return units;
}

// 基线解析要求所有补丁都能识别；新版有补丁失效时，改用未打增强的同版本归档继续逐组试构建。
function readUnenhancedArchive(paths) {
  let sourceVersion = null;
  for (const file of [paths.source, paths.backup, paths.legacyBackup]) {
    if (!file || !fs.existsSync(file)) continue;
    try {
      const asar = readAsar(file);
      const appVersion = getAsarAppVersion(asar);
      if (file === paths.source) sourceVersion = appVersion;
      else if (sourceVersion && appVersion !== sourceVersion) continue;
      if (!hasArchiveEnhancements(asar)) return { path: file, asar, appVersion };
    } catch {
      // 损坏或不可读的候选跳过
    }
  }
  return null;
}

function probeArchive(paths, workDir) {
  const result = { source: paths.source, appVersion: null, patches: [], error: null };
  let baseline;
  let baselineError = null;
  try {
    baseline = resolvePristineBaseline(paths, ALL_PATCHES);
  } catch (error) {
    baselineError = `找不到可用的原版基线：${error.message}`;
    baseline = readUnenhancedArchive(paths);
    if (!baseline) {
      result.error = baselineError;
      return result;
    }
  }
  result.source = baseline.path;
  result.appVersion = baseline.appVersion || null;
  const applicable = applicablePatchesForArchive(baseline.asar, ALL_PATCHES);
  let counter = 0;
  const build = (patches) => {
    const output = path.join(workDir, `probe-${process.pid}-${counter++}.asar`);
    try {
      return buildPatchedArchive(baseline.asar, patches, output);
    } finally {
      fs.rmSync(output, { force: true });
    }
  };
  try {
    for (const { id, compat, key } of build(applicable)) result.patches.push({ id, status: compat, key });
    result.error = baselineError;
    return result;
  } catch (fullError) {
    // 全量构建失败时拆开重试，找出具体是哪一组。
    for (const unit of groupPatches(applicable)) {
      try {
        for (const { id, compat, key } of build(unit)) result.patches.push({ id, status: compat, key });
      } catch (error) {
        for (const { id } of unit) result.patches.push({ id, status: "failed", error: error.message });
      }
    }
    if (!result.patches.some((patch) => patch.status === "failed")) {
      result.error = baselineError || `各组单独通过，组合构建失败：${fullError.message}`;
    }
    return result;
  }
}

function runProbe(asarPaths = []) {
  const targets = asarPaths.length ? asarPaths.map((file) => getAsarPaths(file)) : getArchiveTargetPaths();
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "t3e-probe-"));
  try {
    const archives = targets.map((paths) => probeArchive(paths, workDir));
    const failed = archives.flatMap((a) => a.patches.filter((p) => p.status === "failed").map((p) => p.id));
    const adapted = archives.flatMap((a) => a.patches.filter((p) => p.status === "auto-adapted").map((p) => p.id));
    const broken = failed.length > 0 || archives.some((a) => a.error);
    return {
      enhancerVersion: ENHANCER_VERSION,
      baselineVersion: T3_BASELINE_VERSION,
      verdict: broken ? "needs-fix" : adapted.length ? "needs-review" : "verified",
      failed,
      autoAdapted: adapted,
      archives,
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--asar" && argv[i + 1]) files.push(argv[++i]);
    else {
      console.error("用法: node scripts/adapt-probe.cjs [--asar <原版.asar>]...（缺省探测本机安装）");
      process.exit(1);
    }
  }
  const report = runProbe(files);
  console.log(JSON.stringify(report, null, 2));
  if (report.verdict === "needs-fix") process.exitCode = 2;
}

module.exports = { groupPatches, runProbe };

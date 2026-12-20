"use strict";

// 冻结补丁集门禁：对真实的原版 T3 Code 归档逐个检查「版本检测 → 对应补丁集 → 构建 → 装后状态」。
// 用法：node tests/verify-patchset.cjs <原版 app.asar|server.asar>...
// 每个归档必须是未修改的官方归档，且 T3 Code 版本有对应的冻结补丁集（lib/patchsets/<版本>/）。
//
// 这个门禁证明的是「引擎换用了该版本发布时的补丁集，且装出来的归档被状态检查认作已安装」。
// 补丁本身的行为保证来自冻结：补丁集文件与发布提交逐字节一致（scripts/preflight.cjs 校验 MANIFEST.json），
// 当年的发布验证对它仍然成立。

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  ALL_PATCHES,
  applicablePatchesForArchive,
  buildPatchedArchive,
  getPatchSetForArchive,
  hasArchiveEnhancements,
  inspectArchive,
} = require("../lib/engine.cjs");
const { readAsar, getAsarAppVersion } = require("../lib/asar.cjs");

const files = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
if (files.length === 0) {
  console.error("用法: node tests/verify-patchset.cjs <原版 app.asar|server.asar>...");
  process.exit(1);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "t3e-patchset-"));
try {
  for (const [index, file] of files.entries()) {
    const label = `${path.basename(path.dirname(file))}/${path.basename(file)}`;
    const asar = readAsar(file);
    const version = getAsarAppVersion(asar);
    assert(!hasArchiveEnhancements(asar), `${label} 必须是未修改的官方原版归档`);
    const set = getPatchSetForArchive(asar);
    assert(set, `${label}（T3 Code ${version}）没有对应的冻结补丁集`);
    assert.equal(set.version, version, "补丁集版本必须与归档版本一致");

    const applicable = applicablePatchesForArchive(asar, ALL_PATCHES);
    assert(applicable.length > 0, `${label} 没有可用补丁`);
    const setOrder = set.patches.map((patch) => patch.id);
    assert.deepEqual(
      applicable.map((patch) => patch.id),
      setOrder.filter((id) => applicable.some((patch) => patch.id === id)),
      "补丁必须取自冻结补丁集，并保持冻结时的应用顺序"
    );
    for (const patch of applicable) {
      assert.equal(patch.patchSet?.version, version, `${patch.id} 必须来自 ${version} 冻结补丁集，而不是当前补丁集`);
      assert(!ALL_PATCHES.includes(patch), `${patch.id} 不应是当前补丁集的对象`);
    }

    const out = path.join(tmpDir, `built-${index}.asar`);
    const report = buildPatchedArchive(asar, applicable, out);
    assert.deepEqual(report.map((item) => item.id).sort(), applicable.map((patch) => patch.id).sort());
    for (const item of report) {
      assert.equal(item.compat, "verified", `${item.id} 应命中该版本的原版哈希（verified），而不是跨版本自动适配`);
    }

    const info = inspectArchive(out);
    assert.equal(info.patchSet, version, "装后归档的状态检查必须识别出同一套冻结补丁集");
    assert.equal(info.buildMeta?.patchSet, version, "构建元数据必须记录所用补丁集版本");
    for (const module of info.modules) {
      assert(module.installed, `${module.id} 装后应被识别为已安装（运行时资源须按补丁集自己的目录校验）`);
      assert(!module.outdated && !module.runtimeInvalid, `${module.id} 装后不应被识别为过期，其运行时资源也必须校验通过`);
      assert.equal(module.compat, "verified", `${module.id} 装后兼容层级应为 verified`);
    }
    console.log(`OK  T3 Code ${version}  ${label}  补丁 ${applicable.length} 项（verified）`);
  }
  console.log("\nPATCHSET GATE PASSED.");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

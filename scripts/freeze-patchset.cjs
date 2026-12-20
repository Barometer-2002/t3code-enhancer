"use strict";

// 把某个已发布版本的补丁集原样冻结进 lib/patchsets/<T3 Code 版本>/。
// 用法：node scripts/freeze-patchset.cjs <git-ref> <T3 Code 版本> [--force]
//
// 冻结内容（逐字节取自 git-ref，不做任何改写）：
//   patches/*.cjs、runtime/*.mjs，以及补丁依赖的锚点解析层（resolver / js-ast / host-queries /
//   runtime-loader / packs）。补丁和它依赖的 ESM 运行时、锚点常量必须成套冻结，否则版本对不上。
// 生成内容：
//   index.cjs（补丁清单，抄自 git-ref 的 engine.cjs）、引擎层模块的转发垫片（asar.cjs 等）、MANIFEST.json。
// 引擎检测到归档的 T3 Code 版本等于 <T3 Code 版本> 时，直接使用这套补丁，不再做跨版本试探。

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const REPO_ROOT = path.resolve(__dirname, "..");
const PATCHSETS_DIR = path.join(REPO_ROOT, "lib", "patchsets");
// 随补丁一起冻结的锚点解析层；ref 里没有的（旧版本没有 host-queries）跳过。
const HELPER_FILES = ["resolver.cjs", "js-ast.cjs", "host-queries.cjs", "runtime-loader.cjs", "packs.cjs"];
const VERSION_RE = /^\d+\.\d+\.\d+$/;

function git(args) {
  return execFileSync("git", args, { cwd: REPO_ROOT, maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function listFilesAtRef(ref, dir) {
  const out = git(["ls-tree", "-r", "--name-only", ref, "--", dir]).toString("utf8");
  return out.split(/\r?\n/).filter(Boolean);
}

function showAtRef(ref, file) {
  return git(["show", `${ref}:${file}`]);
}

function existsAtRef(ref, file) {
  try {
    git(["cat-file", "-e", `${ref}:${file}`]);
    return true;
  } catch {
    return false;
  }
}

function extractBlock(source, regex, label) {
  const m = regex.exec(source);
  assert(m, `在 engine.cjs 中找不到 ${label}`);
  return m[0];
}

function freezePatchSet(ref, version, { force = false } = {}) {
  assert(VERSION_RE.test(version), `T3 Code 版本必须形如 0.1.16：${version}`);
  const commit = git(["rev-parse", "--verify", `${ref}^{commit}`]).toString("utf8").trim();
  const baselineSource = showAtRef(ref, "lib/version.cjs").toString("utf8");
  const baseline = /T3_BASELINE_VERSION\s*=\s*"([^"]+)"/.exec(baselineSource)?.[1];
  assert.equal(baseline, version, `${ref} 的基线是 ${baseline}，不是 ${version}，请核对要冻结的提交`);

  const outDir = path.join(PATCHSETS_DIR, version);
  if (fs.existsSync(outDir)) {
    assert(force, `${path.relative(REPO_ROOT, outDir)} 已存在；确需覆盖请加 --force`);
    fs.rmSync(outDir, { recursive: true, force: true });
  }

  const files = new Map(); // 相对 outDir 的路径 -> Buffer
  for (const file of listFilesAtRef(ref, "lib/patches")) {
    if (file.endsWith(".cjs")) files.set(file.slice("lib/".length), showAtRef(ref, file));
  }
  for (const file of listFilesAtRef(ref, "lib/runtime")) {
    if (file.endsWith(".mjs")) files.set(file.slice("lib/".length), showAtRef(ref, file));
  }
  for (const name of HELPER_FILES) {
    if (existsAtRef(ref, `lib/${name}`)) files.set(name, showAtRef(ref, `lib/${name}`));
  }
  assert(files.size > 0 && [...files.keys()].some((k) => k.startsWith("patches/")), `${ref} 里没有 lib/patches`);

  // 补丁和解析层引用的其它引擎层模块（asar.cjs 等）不冻结，生成指向当前版本的转发垫片。
  const shims = new Set();
  for (const [rel, buf] of [...files]) {
    if (!rel.endsWith(".cjs")) continue;
    const fromDir = path.posix.dirname(rel);
    for (const m of buf.toString("utf8").matchAll(/require\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g)) {
      const target = path.posix.normalize(path.posix.join(fromDir, m[1]));
      assert(!target.startsWith(".."), `${rel} 引用了冻结目录之外的模块 ${m[1]}`);
      if (files.has(target) || shims.has(target)) continue;
      assert(!target.includes("/"), `${rel} 引用的 ${m[1]} 不在冻结范围内，也不是 lib 顶层模块`);
      assert(target.endsWith(".cjs"), `${rel} 引用了非 .cjs 模块 ${m[1]}`);
      shims.add(target);
    }
  }
  for (const target of shims) {
    files.set(target, Buffer.from(
      `"use strict";\n// 冻结补丁集共用的引擎层模块：转发到当前版本，不随补丁集冻结。\nmodule.exports = require("../../${target}");\n`,
      "utf8"
    ));
  }

  const engineSource = showAtRef(ref, "lib/engine.cjs").toString("utf8");
  const patchRequires = [...engineSource.matchAll(/^const \w+ = require\("\.\/patches\/[\w-]+\.cjs"\);$/gm)].map((m) => m[0]);
  assert(patchRequires.length > 0, "在 engine.cjs 中找不到补丁模块引用");
  const allPatches = extractBlock(engineSource, /const ALL_PATCHES = \[[\s\S]*?\n\];/, "ALL_PATCHES");
  const runtimeNames = extractBlock(engineSource, /const PATCH_RUNTIME_NAMES = \{[\s\S]*?\n\};/, "PATCH_RUNTIME_NAMES");
  files.set("index.cjs", Buffer.from([
    `"use strict";`,
    ``,
    `// 冻结补丁集：T3 Code ${version}（取自 ${ref} / ${commit.slice(0, 10)}）。`,
    `// 由 scripts/freeze-patchset.cjs 生成并带 MANIFEST.json 校验，请勿手改；适配新版本时只新增、不修改。`,
    `const path = require("node:path");`,
    ``,
    ...patchRequires,
    `const packs = require("./packs.cjs");`,
    ``,
    allPatches,
    ``,
    runtimeNames,
    ``,
    `module.exports = {`,
    `  version: ${JSON.stringify(version)},`,
    `  sourceRef: ${JSON.stringify(ref)},`,
    `  sourceCommit: ${JSON.stringify(commit)},`,
    `  runtimeDir: path.join(__dirname, "runtime"),`,
    `  runtimeNames: PATCH_RUNTIME_NAMES,`,
    `  groups: packs.PATCH_GROUPS ?? [],`,
    `  patches: ALL_PATCHES,`,
    `};`,
    ``,
  ].join("\n"), "utf8"));

  const manifest = {
    version,
    sourceRef: ref,
    sourceCommit: commit,
    files: Object.fromEntries([...files].sort(([a], [b]) => a.localeCompare(b)).map(([rel, buf]) => [rel, sha256(buf)])),
  };
  for (const [rel, buf] of files) {
    const dest = path.join(outDir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
  }
  fs.writeFileSync(path.join(outDir, "MANIFEST.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { outDir, version, commit, fileCount: files.size, shims: [...shims] };
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const force = argv.includes("--force");
  const [ref, version] = argv.filter((arg) => !arg.startsWith("-"));
  if (!ref || !version) {
    console.error("用法: node scripts/freeze-patchset.cjs <git-ref> <T3 Code 版本> [--force]");
    process.exit(1);
  }
  const result = freezePatchSet(ref, version, { force });
  console.log(`已冻结 T3 Code ${result.version} 补丁集 <- ${ref} (${result.commit.slice(0, 10)})`);
  console.log(`  目录: ${path.relative(REPO_ROOT, result.outDir)}  文件: ${result.fileCount}  转发垫片: ${result.shims.join(", ") || "无"}`);
}

module.exports = { freezePatchSet };

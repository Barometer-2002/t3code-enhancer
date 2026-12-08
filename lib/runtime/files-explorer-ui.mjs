/**
 * External ESM runtime for files-changes-explorer enhancements.
 * Clean ESM without minified host variable names.
 */

export function t3NormalizeRelPath(raw) {
  return String(raw || "").replace(/\\/g, "/").replace(/^(?:\.\/)+/, "").replace(/^\/+/, "");
}

export function t3BuildChangedFileTree(files, query) {
  const q = String(query || "").trim().toLowerCase();
  const list = Array.isArray(files) ? files : [];
  const filtered = q
    ? list.filter((f) => String(f?.path || "").toLowerCase().includes(q))
    : list;

  const root = { kind: "dir", name: "", path: "", dirs: new Map(), files: [] };
  const seenPaths = new Set();
  for (const f of filtered) {
    const raw = String(f?.path || "");
    if (!raw || /[\\/]$/.test(raw)) continue;
    const norm = t3NormalizeRelPath(raw);
    if (!norm || seenPaths.has(norm)) continue;
    seenPaths.add(norm);
    const parts = norm.split("/").filter(Boolean);
    if (!parts.length) continue;
    let cur = root;
    let prefix = "";
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      prefix = prefix ? prefix + "/" + seg : seg;
      if (!cur.dirs.has(seg)) {
        cur.dirs.set(seg, { kind: "dir", name: seg, path: prefix, dirs: new Map(), files: [] });
      }
      cur = cur.dirs.get(seg);
    }
    const insertions = Number(f.insertions) || 0;
    const deletions = Number(f.deletions) || 0;
    const rawStatus = String(f?.status || f?.gitStatus || "").trim().toLowerCase();
    const rawOp = String(f?.operation || "").trim().toLowerCase();
    const isNew =
      rawStatus === "added" ||
      rawStatus === "new" ||
      rawStatus === "untracked" ||
      rawStatus === "a" ||
      rawStatus === "??" ||
      rawOp === "add" ||
      rawOp === "create";
    cur.files.push({
      kind: "file",
      name: parts[parts.length - 1],
      path: norm,
      insertions,
      deletions,
      isNew,
    });
  }

  function finalize(node) {
    const dirs = Array.from(node.dirs.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(finalize);
    const sortedFiles = node.files.slice().sort((a, b) => a.name.localeCompare(b.name));
    return {
      kind: "dir",
      name: node.name,
      path: node.path,
      children: dirs.concat(sortedFiles),
    };
  }
  return finalize(root).children;
}

export function createFilesExplorerRuntime(host = {}) {
  const { React, jsx, jsxs, gitQueries, reviewQueries, useQuery, diffPanelStore, rightPanelStore, FileDiff, parseDiff } = host;
  const T3_FE_EMPTY_FILES = [];
  // Attach the comparison to the host's exact navigation request. Opening the
  // same path through All files creates a new surface with the normal preview.
  const fileComparisons = new WeakMap();

  function getFileSurfaces(threadRef) {
    const threadKey = `${threadRef.environmentId}:${threadRef.threadId}`;
    return rightPanelStore.getState().byThreadKey?.[threadKey];
  }

  function fileDiffInput(environmentId, preview, sources, path) {
    for (const kind of ["branch-range", "working-tree"]) {
      const source = sources.find((entry) => entry.kind === kind);
      const file = source?.files?.find((entry) => t3NormalizeRelPath(entry.path) === path);
      if (!file) continue;
      return {
        environmentId,
        input: {
          cacheKey: `files-explorer:${source.diffHash}`,
          preview,
          request: {
            cwd: preview.cwd,
            ...(kind === "branch-range" && preview.baseRef ? { baseRef: preview.baseRef } : {}),
            ...(source.mergeBase ? { mergeBase: source.mergeBase } : {}),
            ignoreWhitespace: preview.ignoreWhitespace,
            file: {
              path: file.path,
              previousPath: file.previousPath,
              changeType: file.changeType,
              sourceKind: kind,
            },
          },
        },
      };
    }
    return null;
  }

  function T3FileComparison({ filePanel, comparison, theme }) {
    const { path, preview, reveal } = comparison;
    const { environmentId } = filePanel;
    const isZh = /^zh/i.test(document.documentElement.lang || navigator.language);
    const metadataQuery = useQuery(React.useMemo(
      () => reviewQueries.diffPreview({ environmentId, input: preview }),
      [environmentId, preview]
    ));
    const input = React.useMemo(
      () => fileDiffInput(environmentId, preview, metadataQuery.data?.sources ?? T3_FE_EMPTY_FILES, path),
      [environmentId, preview, metadataQuery.data, path]
    );
    const { data, isPending, error, refresh } = useQuery(React.useMemo(
      () => input ? reviewQueries.diffFilePatch(input) : null,
      [input]
    ));
    const file = React.useMemo(() => {
      const parsed = parseDiff(data?.diff, "files-explorer", { compactPartialHunkOffsets: true });
      return parsed?.kind === "files" ? parsed.files[0] : null;
    }, [data]);
    const hasRevealed = React.useRef(false);
    const revealChange = (container, _instance, phase) => {
      if (phase === "unmount" || hasRevealed.current) return;
      const line = container.shadowRoot?.querySelector(
        '[data-line][data-line-type="change-addition"], [data-line][data-line-type="change-deletion"]'
      );
      const viewport = container.closest("[data-t3e-file-diff-scroll]");
      if (!line || !viewport) return;
      hasRevealed.current = true;
      viewport.scrollTop += line.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    };
    const scope = input?.input.request.file.sourceKind;
    const baseRef = data?.baseRef ?? preview.baseRef;
    const label = scope === "branch-range"
      ? [isZh ? "分支" : "Branch", baseRef].filter(Boolean).join(" · ")
      : scope ? (isZh ? "未提交" : "Uncommitted") : null;
    const loading = metadataQuery.isPending || (input && isPending);
    const failed = metadataQuery.error || error;
    return jsxs("div", {
      className: "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
      "data-t3e-file-diff": path,
      children: [
        jsxs("div", {
          className: "flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-1 text-xs",
          children: [
            jsx("span", { className: "truncate text-muted-foreground", children: label }),
            jsx("button", {
              type: "button",
              className: "shrink-0 rounded px-2 py-1 hover:bg-accent",
              onClick: () => filePanel.onOpenFile(path),
              children: isZh ? "查看预览" : "View preview",
            }),
          ],
        }),
        jsx("div", {
          className: "min-h-0 min-w-0 flex-1 overflow-auto",
          "data-t3e-file-diff-scroll": "",
          children: file ? jsx(FileDiff, {
            fileDiff: file,
            options: {
              diffStyle: "unified",
              lineDiffType: "none",
              themeType: theme,
              disableFileHeader: true,
              onPostRender: reveal ? revealChange : undefined,
            },
          }) : jsxs("div", {
            className: "flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground",
            children: [
              jsx("span", {
                role: "status",
                children: loading ? (isZh ? "正在加载变更…" : "Loading changes…")
                  : failed ? (isZh ? "无法加载变更" : "Could not load changes")
                  : (isZh ? "没有可显示的文本差异" : "No text diff to display"),
              }),
              failed ? jsx("button", {
                type: "button",
                className: "underline",
                onClick: input ? refresh : metadataQuery.refresh,
                children: isZh ? "重试" : "Retry",
              }) : null,
            ],
          }),
        }),
      ],
    });
  }

  function T3FilePreviewContent({ filePanel, theme, preview }) {
    const { threadRef, relativePath, revealRequestId } = filePanel;
    if (!threadRef || !relativePath || !revealRequestId || filePanel.attachment) return preview;
    const surface = getFileSurfaces(threadRef)?.surfaces.find(
      (entry) => entry.kind === "file" && entry.revealRequestId === revealRequestId
    );
    const comparison = fileComparisons.get(surface);
    return comparison && t3NormalizeRelPath(relativePath) === comparison.path
      ? jsx(T3FileComparison, { filePanel, comparison, theme }, revealRequestId)
      : preview;
  }

  function t3EnsureFeStyles() {
    if (typeof document === "undefined" || !document.head || document.getElementById("t3e-fe-styles")) return;
    const st = document.createElement("style");
    st.id = "t3e-fe-styles";
    st.textContent = `
.t3e-fe-changes-wrap{display:flex;flex-direction:column;gap:2px;padding:6px 8px 4px;border-bottom:1px solid var(--cx-line-soft,var(--border))}
.t3e-fe-section{display:flex;flex-direction:column;min-height:0;min-width:0;max-width:100%}
.t3e-fe-all-changes-btn,.t3e-fe-sec-hdr{display:flex;align-items:center;gap:6px;width:100%;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--cx-ink-2,var(--foreground));font-size:12px;line-height:18px;font-weight:500;text-align:left;cursor:pointer}
.t3e-fe-all-changes-btn:hover,.t3e-fe-sec-hdr:hover,.t3e-fe-dir-row:hover,.t3e-fe-file-row:hover{background:var(--cx-hover,var(--accent))}
.t3e-fe-all-files-hdr{margin:4px 8px 0;width:calc(100% - 16px)}
.t3e-fe-icon,.t3e-fe-file-icon{width:14px;height:14px;flex:0 0 auto;opacity:.85}
.t3e-fe-chev{width:13px;height:13px;flex:0 0 auto;opacity:.7;transition:transform .12s ease}
.t3e-fe-chev.is-open{transform:rotate(90deg)}
.t3e-fe-trunc{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.t3e-fe-count{font-family:var(--font-mono);font-size:11px;line-height:16px;opacity:.7;flex:0 0 auto}
.t3e-fe-dot{width:5px;height:5px;border-radius:999px;background:var(--cx-accent,var(--app-theme-accent,var(--ring,#3a83f7)));flex:0 0 auto}
.t3e-fe-changed-list{display:flex;flex-direction:column;gap:2px}
.t3e-fe-dir-row,.t3e-fe-file-row{display:flex;align-items:center;gap:6px;width:100%;height:28px;padding-right:6px;border:0;border-radius:8px;background:transparent;color:var(--cx-ink-1,var(--foreground));font-size:13px;line-height:20px;text-align:left}
.t3e-fe-dir-row{cursor:pointer}
.t3e-fe-file-row.is-active{background:var(--cx-selected,var(--accent))}
.t3e-fe-file-name{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.t3e-fe-file-name.is-add{color:var(--cx-diff-add,#00a240)}
.t3e-fe-file-name.is-mod{color:var(--cx-accent,var(--app-theme-accent,var(--ring,#3a83f7)))}
.t3e-fe-badge{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:0;border-radius:4px;background:transparent;cursor:pointer;flex:0 0 auto}
.t3e-fe-badge.is-add{color:#15803d}
.t3e-fe-badge.is-mod{color:var(--warning,#d97706)}
.dark .t3e-fe-file-name.is-add,.dark .t3e-fe-badge.is-add{color:#4ade80}
.t3e-fe-empty{padding:6px 10px;font-size:12px;opacity:.65}
`;
    if (typeof document.head.prepend === "function") document.head.prepend(st);
    else if (typeof document.head.insertBefore === "function") document.head.insertBefore(st, document.head.firstChild || null);
    else document.head.appendChild(st);
  }

  function T3FeAllChangesIcon() {
    return jsxs("svg", {
      className: "t3e-fe-icon",
      width: 14,
      height: 14,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.6",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      children: [
        jsx("path", { d: "M8 6h13M8 12h13M8 18h13" }),
        jsx("circle", { cx: "3.5", cy: "6", r: "1", fill: "currentColor", stroke: "none" }),
        jsx("circle", { cx: "3.5", cy: "12", r: "1", fill: "currentColor", stroke: "none" }),
        jsx("circle", { cx: "3.5", cy: "18", r: "1", fill: "currentColor", stroke: "none" })
      ]
    });
  }

  function T3FeChevron({ open }) {
    return jsx("svg", {
      className: open ? "t3e-fe-chev is-open" : "t3e-fe-chev",
      width: 12,
      height: 12,
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.6",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      children: jsx("path", { d: "M6 4l4 4-4 4" })
    });
  }

  function t3FeFileAccent(name) {
    const ext = String(name || "").toLowerCase().split(".").pop();
    if (ext === "js" || ext === "cjs" || ext === "mjs" || ext === "jsx") return "#d97706";
    if (ext === "ts" || ext === "tsx") return "#2563eb";
    if (ext === "json") return "#ea580c";
    if (ext === "md" || ext === "mdx") return "#16a34a";
    if (ext === "css" || ext === "scss") return "#7c3aed";
    if (ext === "py") return "#0284c7";
    return "";
  }

  function T3FeFileIcon({ name }) {
    const accent = t3FeFileAccent(name);
    return jsxs("svg", {
      className: "t3e-fe-file-icon",
      width: 14,
      height: 14,
      style: accent ? { color: accent, opacity: 0.85 } : undefined,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.6",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      children: [
        jsx("path", { d: "M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z" }),
        jsx("path", { d: "M14 2v5h5" })
      ]
    });
  }

  function T3FeDiffBadge({ isNew, onClick, title }) {
    return jsx("button", {
      type: "button",
      className: isNew ? "t3e-fe-badge is-add" : "t3e-fe-badge is-mod",
      "aria-label": title,
      onClick,
      children: isNew
        ? jsx("svg", {
            viewBox: "0 0 12 12",
            width: 10,
            height: 10,
            fill: "none",
            stroke: "currentColor",
            strokeWidth: "1.8",
            strokeLinecap: "round",
            "aria-hidden": true,
            children: jsx("path", { d: "M6 2.5v7M2.5 6h7" })
          })
        : jsx("svg", {
            viewBox: "0 0 12 12",
            width: 10,
            height: 10,
            fill: "currentColor",
            "aria-hidden": true,
            children: jsx("circle", { cx: "6", cy: "6", r: "2" })
          })
    });
  }

  function T3FeChangedTreeNodes({
    nodes,
    depth,
    isSearching,
    collapsedDirs,
    onToggleDir,
    normSelected,
    onOpenDiff,
    revealChangeLabel
  }) {
    return nodes.map((node) => {
      const padLeft = 10 + depth * 14;
      if (node.kind === "dir") {
        const isOpen = isSearching || !collapsedDirs[node.path];
        return jsxs(
          React.Fragment,
          {
            children: [
              jsxs("button", {
                type: "button",
                className: "t3e-fe-dir-row",
                style: { paddingLeft: padLeft + "px" },
                "aria-expanded": isOpen,
                title: node.path,
                onClick: () => onToggleDir(node.path),
                children: [
                  jsx(T3FeChevron, { open: isOpen }),
                  jsx("span", { className: "t3e-fe-trunc", children: node.name }),
                  jsx("span", { className: "t3e-fe-dot", "aria-hidden": true })
                ]
              }),
              isOpen
                ? jsx(T3FeChangedTreeNodes, {
                    nodes: node.children,
                    depth: depth + 1,
                    isSearching,
                    collapsedDirs,
                    onToggleDir,
                    normSelected,
                    onOpenDiff,
                    revealChangeLabel
                  })
                : null
            ]
          },
          "d:" + node.path
        );
      }
      const isActive = normSelected === node.path;
      const isNew = node.isNew === true;
      return jsxs(
        "div",
        {
          className: isActive ? "t3e-fe-file-row is-active" : "t3e-fe-file-row",
          style: { paddingLeft: padLeft + 4 + "px" },
          children: [
            jsxs("button", {
              type: "button",
              className: "t3e-fe-file-main",
              style: {
                display: "flex",
                alignItems: "center",
                gap: "7px",
                flex: "1 1 0%",
                minWidth: 0,
                height: "100%",
                border: 0,
                padding: 0,
                background: "transparent",
                color: "inherit",
                textAlign: "left",
                cursor: "pointer"
              },
              title: node.path,
              "aria-current": isActive ? "true" : undefined,
              onClick: () => onOpenDiff(node.path, false),
              children: [
                jsx(T3FeFileIcon, { name: node.name }),
                jsx("span", {
                  className: isNew ? "t3e-fe-file-name is-add" : "t3e-fe-file-name is-mod",
                  children: node.name
                })
              ]
            }),
            jsx(T3FeDiffBadge, {
              isNew,
              title: revealChangeLabel,
              onClick: () => onOpenDiff(node.path, true)
            })
          ]
        },
        "f:" + node.path
      );
    });
  }

  function T3FilesChangesLayout({
    header,
    errorNode,
    moreNode,
    loadingNode,
    allFilesNode,
    environmentId,
    cwd,
    threadRef,
    searchQuery,
    selectedPath,
    onOpenFile,
    hostFolder,
    expandAllSyncRef
  }) {
    t3EnsureFeStyles();
    const isZh = typeof document !== "undefined" && /^zh/i.test(document.documentElement?.lang || (typeof navigator !== "undefined" ? navigator.language : "") || "");
    const [changesOpen, setChangesOpen] = React.useState(true);
    const [allFilesOpen, setAllFilesOpen] = React.useState(true);
    const [collapsedDirs, setCollapsedDirs] = React.useState({});
    React.useEffect(() => {
      t3EnsureFeStyles();
    }, []);
    React.useEffect(() => { setCollapsedDirs({}); }, [cwd]);

    const canShowChanges = Boolean(!hostFolder && environmentId && cwd && threadRef);
    const statusAtom = React.useMemo(
      () => canShowChanges && typeof gitQueries?.status === "function" ? gitQueries.status({ environmentId, input: { cwd } }) : null,
      [canShowChanges, environmentId, cwd]
    );
    const statusQuery = typeof useQuery === "function" ? useQuery(statusAtom) : { data: null };
    const isRepo = statusQuery?.data ? statusQuery.data.isRepo !== false : true;
    const workingFiles = statusQuery?.data?.workingTree?.files ?? T3_FE_EMPTY_FILES;
    const branchChanges = statusQuery?.data?.branchChanges ?? null;
    const branchBaseRef = branchChanges?.baseRef ?? null;
    // git status 只给未提交文件和行数；「是不是新文件」和已提交到分支的文件要从 diff 预览元数据里取。
    const hasStatus = Boolean(statusQuery?.data);
    const diffPreviewInput = React.useMemo(
      () => ({ cwd, metadataOnly: true, ignoreWhitespace: false, ...(branchBaseRef ? { baseRef: branchBaseRef } : {}) }),
      [cwd, branchBaseRef]
    );
    const previewAtom = React.useMemo(
      () => canShowChanges && isRepo && hasStatus && typeof reviewQueries?.diffPreview === "function"
        ? reviewQueries.diffPreview({
            environmentId,
            input: diffPreviewInput,
          })
        : null,
      [canShowChanges, isRepo, hasStatus, diffPreviewInput, environmentId]
    );
    const previewQuery = typeof useQuery === "function" ? useQuery(previewAtom) : { data: null };
    const sources = previewQuery?.data?.sources ?? T3_FE_EMPTY_FILES;
    // 预览查询不会自己跟着工作区变化刷新。
    const statusKey = workingFiles.map((file) => `${file.path}:${file.insertions}:${file.deletions}`).join("|") +
      `|${branchChanges?.insertions}:${branchChanges?.deletions}`;
    React.useEffect(() => { previewQuery?.refresh?.(); }, [statusKey]);
    // Same array between renders, otherwise the tree memo below rebuilds every time.
    const rawFiles = React.useMemo(() => {
      const known = new Set(workingFiles.map((file) => t3NormalizeRelPath(file.path)));
      const added = new Set();
      const branchOnly = [];
      for (const source of sources) {
        for (const file of source.files ?? []) {
          const path = t3NormalizeRelPath(file.path);
          if (file.changeType === "new") added.add(path);
          if (source.kind !== "branch-range" || known.has(path)) continue;
          known.add(path);
          branchOnly.push({ path: file.path, insertions: file.additions ?? 0, deletions: file.deletions ?? 0 });
        }
      }
      if (branchOnly.length === 0 && added.size === 0) return workingFiles;
      return [...workingFiles, ...branchOnly].map((file) => added.has(t3NormalizeRelPath(file.path)) ? { ...file, status: "added" } : file);
    }, [workingFiles, sources]);
    const totalChanges = rawFiles.length;
    const showChangesSplit = canShowChanges && isRepo && totalChanges > 0;
    const showChangedTree = showChangesSplit && changesOpen;
    const treeNodes = React.useMemo(
      () => showChangedTree ? t3BuildChangedFileTree(rawFiles, searchQuery) : T3_FE_EMPTY_FILES,
      [showChangedTree, rawFiles, searchQuery]
    );

    const toggleDir = (dirPath) => {
      setCollapsedDirs((prev) => ({ ...prev, [dirPath]: !prev[dirPath] }));
    };

    if (expandAllSyncRef) {
      expandAllSyncRef.current = (expand) => {
        if (expand) {
          setChangesOpen(true);
          setAllFilesOpen(true);
          setCollapsedDirs({});
        } else {
          const collapsed = {};
          const collectDirs = (nodes) => {
            for (const node of nodes) {
              if (node.kind === "dir") {
                collapsed[node.path] = true;
                collectDirs(node.children);
              }
            }
          };
          collectDirs(showChangedTree ? treeNodes : t3BuildChangedFileTree(rawFiles, searchQuery));
          setCollapsedDirs(collapsed);
        }
      };
    }
    React.useEffect(() => () => {
      if (expandAllSyncRef) expandAllSyncRef.current = null;
    }, [expandAllSyncRef]);

    const openFileDiff = (path, reveal) => {
      onOpenFile(path);
      const pane = getFileSurfaces(threadRef);
      const surface = pane?.surfaces.find((entry) => entry.id === pane.activeSurfaceId);
      if (surface?.kind === "file" && t3NormalizeRelPath(surface.relativePath) === path) {
        fileComparisons.set(surface, { path, reveal, preview: diffPreviewInput });
      }
    };
    const openAllChanges = (ev) => {
      if (ev) ev.stopPropagation();
      if (!threadRef) return;
      if (diffPanelStore?.getState) {
        diffPanelStore.getState().selectGitScope(threadRef, workingFiles.length > 0 ? "unstaged" : "branch");
      }
      if (rightPanelStore?.getState) {
        rightPanelStore.getState().open(threadRef, "diff");
      }
    };

    const allChangesLabel = isZh ? "所有更改" : "All changes";
    const changedFilesLabel = isZh ? "已更改的文件" : "Changed files";
    const allFilesLabel = isZh ? "所有文件" : "All files";
    const revealChangeLabel = isZh ? "定位到第一处变更" : "Jump to first change";
    const normSelected = typeof selectedPath === "string" ? t3NormalizeRelPath(selectedPath) : "";
    const isSearching = Boolean(String(searchQuery || "").trim());

    return jsxs(React.Fragment, {
      children: [
        header,
        showChangesSplit
          ? jsxs("div", {
              className: "t3e-fe-changes-wrap",
              children: [
                jsxs("button", {
                  type: "button",
                  className: "t3e-fe-all-changes-btn",
                  onClick: openAllChanges,
                  title: isZh ? "打开侧边栏变更专栏查看全部 Diff" : "Open Changes diff view",
                  children: [
                    jsx(T3FeAllChangesIcon, {}),
                    jsx("span", { className: "t3e-fe-trunc", children: allChangesLabel }),
                    jsx("span", { className: "t3e-fe-count", children: totalChanges })
                  ]
                }),
                jsxs("div", {
                  className: "t3e-fe-section",
                  children: [
                    jsxs("button", {
                      type: "button",
                      className: "t3e-fe-sec-hdr",
                      "aria-expanded": changesOpen,
                      onClick: () => setChangesOpen((v) => !v),
                      children: [
                        jsx(T3FeChevron, { open: changesOpen }),
                        jsx("span", { className: "t3e-fe-trunc", children: changedFilesLabel }),
                        jsx("span", { className: "t3e-fe-dot", "aria-hidden": true })
                      ]
                    }),
                    changesOpen
                      ? jsx("div", {
                          className: "t3e-fe-changed-list",
                          children: treeNodes.length > 0
                            ? jsx(T3FeChangedTreeNodes, {
                                nodes: treeNodes,
                                depth: 1,
                                isSearching,
                                collapsedDirs,
                                onToggleDir: toggleDir,
                                normSelected,
                                onOpenDiff: openFileDiff,
                                revealChangeLabel
                              })
                            : jsx("div", {
                                className: "t3e-fe-empty",
                                children: isZh ? "无匹配的更改文件" : "No matching changed files"
                              })
                        })
                      : null
                  ]
                })
              ]
            })
          : null,
        showChangesSplit
          ? jsxs("button", {
              type: "button",
              className: "t3e-fe-sec-hdr t3e-fe-all-files-hdr",
              "aria-expanded": allFilesOpen,
              onClick: () => setAllFilesOpen((v) => !v),
              children: [
                jsx(T3FeChevron, { open: allFilesOpen }),
                jsx("span", { className: "t3e-fe-trunc", children: allFilesLabel })
              ]
            })
          : null,
        jsxs("div", {
          className: "flex min-h-0 flex-1 flex-col overflow-hidden",
          style: showChangesSplit && !allFilesOpen ? { display: "none" } : undefined,
          children: [errorNode, moreNode, loadingNode, allFilesNode]
        })
      ]
    });
  }

  return {
    t3NormalizeRelPath,
    t3BuildChangedFileTree,
    T3FeChangedTreeNodes,
    T3FilesChangesLayout,
    T3FilePreviewContent,
  };
}

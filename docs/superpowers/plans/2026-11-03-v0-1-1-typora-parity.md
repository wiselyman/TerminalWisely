# TerminalWisely 0.1.1 Typora Parity Implementation Plan

> **For agentic workers:** Use the task sequence below. Every task follows test-first red/green and ends with its focused verification.

**Goal:** Deliver a cross-platform Markdown authoring workbench in Home and Hosts whose feature matrix and macOS performance meet the confirmed Typora comparison target before 0.1.1 release.

**Architecture:** Keep `MarkdownWysiwygEditor` as the shared editing surface and evolve MarkWisely state from one document per desktop target to multiple target-scoped documents. Add focused modules for file opening/association, document recovery, workspace browsing/search, editor preferences/features, and format adapters; retain terminal preview as a separate quick-preview flow.

**Tech Stack:** React/TypeScript, Vditor, Zustand, Tauri 2/Rust, Vitest, Playwright, Cargo tests, platform bundle metadata, optional detected Pandoc executable.

**Spec:** User-approved 0.1.1 Typora parity plan in the conversation (2026-11-03).

## Global Constraints

- Windows, macOS, and Linux must support the Markdown workbench; macOS paired performance comparison is the release gate.
- Home local files and each SSH host's remote files, recents, open documents, and drafts remain isolated.
- Home system `.md` and `.markdown` opens route to Home MarkWisely; in-app open remains available.
- Hosts file tree/search only access the selected root on the currently connected host; recursive content search is explicit, cancellable, and skips hidden entries by default.
- Local/remote relative image files are supported; cloud image hosting is out of scope.
- Built-in formats work offline; additional Pandoc formats are enabled only when a compatible executable is detected and are never bundled.
- Unknown Markdown extensions and raw HTML must survive save round-trips unchanged; unsafe or unsupported blocks are surfaced in source/compatibility view.
- KaTeX/MathJax and major diagram rendering resources are self-hosted and work offline.
- Existing preview, save, dirty-close, target isolation, export-to-local, and Home/Hosts entry behaviors remain covered.
- Every task adds a failing test before production changes; do not add behavior absent from this plan.

## Review Focus

- Reopening a document with unsupported syntax must not silently rewrite or drop source; cover with round-trip fixtures containing raw HTML, YAML, and unknown fenced blocks.
- Opening a Markdown file through the OS while TerminalWisely is already running must deliver every path without creating a second editor state; cover repeated and multiple paths.
- Slow/failing SSH directory listing or search must remain cancellable and must not leak results across host switches; cover delayed, rejected, and switched-target cases.
- A failed autosave or recovery write must retain the dirty buffer and clearly expose the failure; cover retry and close protection.
- Large documents and image-heavy documents must not block typing or leak object URLs; cover benchmark fixtures and editor lifecycle tests.

---

## 要保住的旧行为

- 点击终端输出中的 Markdown 路径仍打开快速预览，不会强制切到 MarkWisely。
- Home 与每个 SSH 主机的 MarkWisely 文档、近期文件和编辑状态互不串用。
- Home MarkWisely 使用本机读写；Hosts MarkWisely 使用当前 SSH 会话读写，不建立影子 SSH 会话。
- Hosts 离开 Desktop 后返回仍恢复对应桌面应用；关闭脏文档前必须先保存成功。
- 图片相对路径继续以 Markdown 文件所在目录解析；Hosts 导出的 HTML/PDF/DOCX 仍写入运行应用的本机。
- 浅色/深色主题、中文/英文界面、现有 Vditor 快速预览和 source/WYSIWYG 切换继续可用。

## 架构

- `src/components/preview/MarkdownWysiwygEditor.tsx` 保持编辑器薄壳；新增 `src/lib/markdownEditor/` 下的 source round-trip、统计、偏好、扩展资源和性能测量逻辑。
- `src/stores/markWiselyStore.ts` 负责 target-key 下的多文档、每文档 dirty/save 状态与 recents；草稿恢复放入独立 `markWiselyRecovery` 模块。
- `src/components/desktop/MarkWiselyWindow.tsx` 负责工作台组合；新增 `MarkWiselyDocumentTabs`、`MarkWiselySidebar`、`MarkWiselyQuickOpen`、`MarkWiselySearch` 组件，不把文件树/搜索逻辑继续堆进窗口组件。
- 本机文件系统 API 复用 `src/lib/localFsApi.ts`；远程目录/文本检索新增 Rust command 封装并通过现有 `session_id` SSH 会话访问。
- Tauri OS 文件打开由独立 Rust `markdown_open` 模块解析启动参数/单实例事件；bundle 关联分别由 Tauri config、Windows installer、macOS bundle metadata、Linux desktop/MIME metadata 配置。
- 导入导出放在独立 `src/lib/markdownImportExport/` adapters；内置 HTML/PDF/DOCX 保持本机输出，Pandoc adapter 使用检测到的可执行路径并返回结构化错误。
- 性能基准脚本与固定样例放入 `scripts/markdown-benchmark/`；比较报告只记录采样结果，不将未测数据写成静态性能声明。

## 设计

- Home 路径：Home → Desktop → MarkWisely Dock；首页提供新建、打开、最近文档。系统双击 `.md`/`.markdown` 直接聚焦 Home 工作台并打开文件。加载显示于工作台标签/编辑区，错误显示在工作台内并保留原输入。
- Hosts 路径：连接主机 → Desktop → MarkWisely → 选择远程根目录 → 浏览文件；标题栏/侧栏提供大纲、文件树/列表和搜索入口。搜索由用户提交后显示进度与取消按钮；空结果、错误和权限失败均留在搜索区域。
- 文档标签显示文件名与脏标记；关闭脏文档先保存，保存失败时留在当前标签并显示错误。崩溃恢复提示展示文档路径、恢复/丢弃操作，不自动覆盖磁盘文件。
- 编辑区保留品牌化工具栏、清晰留白、可读行宽；主题/CSS/拼写/自动配对/智能标点设置集中在工作台偏好面板。专注/打字机模式和统计可从状态/视图控件切换。
- 不支持或危险的 Markdown 块显示兼容提示并可切源码查看；保存时未经编辑的原始片段保持字节级文本不变。导入/导出加载状态及缺失 Pandoc 提示留在格式选择界面。

## 任务

### Task 1: 本机与远程图片插入和路径保真

**Files:** `MarkdownWysiwygEditor.tsx`, `markdownImagePath.ts`, `previewRemoteBytes.ts`, `localFsApi.ts`; focused Vitest and preview/MarkWisely Playwright specs.

**Interfaces:** Shared editor receives a typed storage adapter derived from `target` and `filePath`; adapter writes bytes beside the Markdown and returns a relative link. Existing preview call sites retain current behavior.

- [x] Write tests for local image upload, collision-safe names, spaces/unicode paths, and relative link encoding; run tests and observe failures for missing path encoding, collision handling, and Unicode preservation.
- [x] Add local image writes beside the active Markdown, use the same SSH upload path for remote documents, encode relative Markdown destinations, and avoid existing filenames.
- [x] Run focused Vitest, production build, and Home local-image Playwright flow. Remote upload remains covered by the existing SSH preview byte path but has not yet received a new upload-specific E2E case.

### Task 2: Multi-document target-scoped state and tabs

**Files:** `markWiselyStore.ts`, `MarkWiselyWindow.tsx`, new `MarkWiselyDocumentTabs.tsx`, corresponding store/component tests and `e2e/host-desktop.spec.ts` / Home E2E.

**Interfaces:** Store document records gain stable `documentId`; `documents[targetKey]` becomes an ordered collection with `activeDocumentId`. Store actions open, activate, close, save, and save-as by `(targetKey, documentId)`; persisted recents remain keyed by `local` or host key.

- [x] Add failing store tests for two documents per target and active selection; run tests and observe the missing multi-document API.
- [x] Implement target-scoped document lists, active document selection, independent per-document save/close actions, and a separate tab strip.
- [x] Add Playwright coverage for opening/switching tabs and run store, Host MarkWisely E2E, and build checks. Save failure and tab-close failure stay covered by the store save failure regression and require additional UI-specific coverage in the release gate task.

### Task 3: Crash-safe draft recovery

**Files:** new `src/lib/markWiselyRecovery.ts` and test; store/window integration; `src/e2e/tauriCoreMock.ts`; MarkWisely Playwright specs.

**Interfaces:** `saveDraft(targetKey, documentId, path, text)`, `readDrafts()`, `removeDraft(targetKey, documentId)` use versioned local app storage; recovery records never contain SSH credentials and are partitioned by stable local/host identity.

- [x] Test draft write/read/remove, malformed records, target partition; store tests cover debounced persistence and removal after successful save. Failed storage write coverage is still needed.
- [x] Verify the recovered-draft store test failed before implementation.
- [x] Persist dirty buffers, offer Restore/Discard when a document opens, and clear draft only after successful save or explicit discard.
- [x] Verify E2E restore, discard, save-failure retention, and close protection. Home covers restore/discard, a failed write retaining the editor and blocking close, then retry and reopen.

### Task 4: OS Markdown file association and open-file delivery

**Files:** Tauri Rust config/installer metadata, new `src-tauri/src/markdown_open.rs`, `lib.rs`, frontend open-event bridge, `App.tsx`/Home MarkWisely integration, Rust unit tests, platform packaging smoke tests and Playwright.

**Interfaces:** Rust emits validated `MarkdownOpenRequest { paths: Vec<PathBuf> }`; frontend queue handles requests before Home UI mounts and forwards each path to local MarkWisely open action. Bundle registration supports `.md` and `.markdown` on Windows/macOS/Linux.

- [x] Add failing Rust tests for path filtering, relative path resolution, multiple incoming paths, and paths with spaces/non-ASCII characters; add frontend queue tests for batches arriving during delivery and a store test for duplicate delivery.
- [x] Verify red failures for Rust helper, frontend queue helper, and duplicate document delivery.
- [x] Register `.md`/`.markdown` in Tauri bundle associations and Linux MIME metadata; add macOS open events, Windows/Linux single-instance forwarding, and a pending-path command.
- [ ] Add packaging/config checks and Playwright for direct OS open, already-running app, and multiple files; static smoke and Rust/queue/store tests pass, native association install testing remains.

### Task 5: Markdown source round-trip and compatibility mode

**Files:** new `src/lib/markdownEditor/sourceRoundTrip.ts` + tests; editor integration; compatibility UI component and styles; Playwright.

**Interfaces:** `createRoundTripDocument(source)` returns editable supported regions plus immutable source spans; `serializeRoundTripDocument(model, edits)` preserves untouched unsupported spans and raw HTML exactly. The editor exposes WYSIWYG/source/compatibility state.

- [x] Add fixtures/tests for YAML front matter, raw HTML, unknown fenced languages, footnotes, references, and mixed supported/unsupported blocks.
- [x] Confirm round-trip tests failed before the serializer was implemented.
- [x] Implement preserved source spans and an automatic localized source editor fallback for content the visual editor cannot safely round-trip.
- [x] Verify editing supported prose in compatibility mode preserves the surrounding unsupported syntax in Home Playwright.

### Task 6: Typora baseline editor features and offline rendering

**Files:** focused editor feature modules under `src/lib/markdownEditor/`, `MarkdownWysiwygEditor.tsx`, vendored Vditor resources/configuration, i18n locales, editor tests and E2E.

**Interfaces:** editor feature registry provides toolbar/menu commands and preference-controlled behaviors; offline renderer registry loads local math and diagram assets, never a CDN at runtime.

- [ ] Add tests/E2E for headings, inline formatting, lists/task lists, blockquotes, tables (row/column insert/delete/alignment), code fences/languages, links/internal anchors, TOC, math, diagrams, image drag/drop/paste, YAML front matter, auto-pair, smart punctuation, and spellcheck toggle. Spellcheck, KaTeX, and Mermaid offline paths are covered; the broader interaction matrix remains.
- [ ] Confirm each uncovered feature fails or is absent in focused UI checks before production edits.
- [ ] Implement the missing feature commands/renderers and package all runtime assets locally. Vditor math/diagram assets are already copied locally; per-feature offline E2E validation remains.
- [ ] Verify offline rendering with network disabled and run feature-focused E2E plus bundle resource checks. Math and Mermaid pass with external requests blocked; broader diagrams and the full feature matrix remain.

### Task 7: Workbench file tree/list, outline, quick open, and explicit search

**Files:** `MarkWiselySidebar.tsx`, `markWiselyWorkspace.ts`, new `markWiselyOutline.ts`, local filesystem APIs, existing SSH listing/preview commands, store, styles, i18n, E2E.

**Interfaces:** local and remote providers expose `listMarkdown(root, options)`, `searchMarkdown(root, query, cancelToken, onProgress)` and `readMarkdown(path)`; remote provider uses current SSH session. Search defaults to skipping hidden entries and returns cancellable progress/results.

- [x] Add tests for file tree/list ordering, current heading sync/filter, fuzzy quick open, explicit search, hidden path exclusion, cancel, permission/error, host switch isolation, and large result sets. Vitest covers parsing/filtering, hidden paths, unreadable files, cancellation, and 500 results; Playwright covers heading sync/navigation, Home search cancellation, and host-switch isolation.
- [x] Run tests and confirm the new workspace module was absent before implementation.
- [x] Implement local/SSH providers, root-scoped sidebar browsing, fuzzy quick open, progress, cancel, hidden-file exclusion, and error/loading/empty states.
- [x] Add Home local and Hosts remote E2E flows, including cancellation and host switch; verify existing terminal preview remains unchanged. Home browse/search/cancel, Hosts browse/search/root switch/host switch, and terminal quick-preview flows pass.

**Ruling:** Keep the root-scoped tree, quick-open, outline, and search UI in `MarkWiselySidebar`; move reusable parsing/traversal into `markWiselyOutline.ts` and `markWiselyWorkspace.ts`. These UI surfaces share the active root/session and cancellation lifecycle. Cost if wrong: the sidebar remains a larger component and isolated UI tests require more setup.

### Task 8: Themes, preferences, focus/typewriter, and document statistics

**Files:** new editor preference store/schema, theme registry/styles, statistics utilities/tests, workbench preference panel, editor integration, i18n and visual E2E.

**Interfaces:** preferences are versioned and persisted per app profile; `countMarkdown(text, selection?)` reports words, characters, lines, and estimated reading time; theme selection affects editor only and supports safe custom CSS scoped to the editor root.

- [x] Add tests for preference migration, focus/typewriter toggles, theme isolation, and CSS scope. Word statistics already cover mixed Chinese/English, selection, and code fences.
- [x] Observe red failures for the statistics utility and verify it after implementation.
- [x] Implement preferences/theme registry, focus and typewriter modes, and scoped custom CSS. Word/character/line/read-time statistics are implemented.
- [x] Verify keyboard access, light/dark screenshots, persistence, and no style bleed into chat/terminal. Home keyboard operation, preference persistence, theme isolation, CSS scope, and caret centering pass Playwright; macOS light/dark snapshots are captured and pass comparison.

### Task 9: Built-in and Pandoc import/export adapters

**Files:** new `src/lib/markdownImportExport/` adapters and tests; MarkWisely export UI; Rust executable detection/launch helper and tests; i18n; Playwright.

**Interfaces:** adapter registry lists built-ins and conditionally detected Pandoc formats; `importDocument(format, bytes)` and `exportDocument(format, source)` return typed success/error results. External process execution uses argument arrays, bounded output, cancellation, and no shell interpolation.

- [x] Add tests for built-in HTML/PDF/DOCX, Pandoc absent/present and invalid output, process failure/cancellation, round-trip fixture preservation, and corrected extensions. Adapter tests cover these contracts; existing PDF/DOCX renderer and extension tests remain in place.
- [x] Verify red failures for unsupported formats and dependency handling. The new adapter test first failed because `adapters.ts` did not exist; a Hosts export E2E then caught and reproduced an HTML text-write regression before it was corrected.
- [x] Implement adapter registry, safe process invocation, and UI explanations while retaining本机输出行为. Built-in exports route through the registry; a bounded/cancellable Rust Pandoc bridge, detected output/import formats, confirmed import-into-current-document flow, and cancel action are present. Existing local export destinations remain intact.
- [x] Verify built-in exports offline and Pandoc formats only when detected; run import/export E2E. Hosts export and Home import Playwright paths pass; Rust tests exercise installed Pandoc DOCX import and HTML export on this macOS host.

### Task 10: Performance harness, cross-platform acceptance, and release gate

**Files:** `scripts/markdown-benchmark/` fixtures/runner/report schema; benchmark documentation; `docs/TEST_MATRIX.md`; smoke checks and visual E2E as needed.

**Interfaces:** runner records app/Typora version, OS/hardware, fixture hash, warm/cold condition, and repeated samples for startup/open/input/scroll/save; report compares medians and fails macOS gate when any key metric exceeds Typora by more than 10%.

- [x] Add deterministic analyzer tests for sample aggregation, metadata completeness, missing/placeholder samples, and 10% threshold boundaries.
- [x] Run tests and observe the missing analyzer and placeholder acceptance before implementation.
- [ ] Implement paired timing collection and report generation; median analyzer, paired report builder, and deterministic fixtures are implemented. Actual application timing capture still requires both apps on the reference device.
- [ ] Run benchmark on the agreed macOS reference device and record actual results; run platform build/association checks and `node scripts/check-no-agent-hardcoding.mjs`.
- [x] Run planned Playwright paths and `./scripts/run-all-tests.sh`; update `docs/TEST_MATRIX.md`. Current full suite passes; release remains blocked on unfinished feature-matrix items and the macOS Typora performance comparison.

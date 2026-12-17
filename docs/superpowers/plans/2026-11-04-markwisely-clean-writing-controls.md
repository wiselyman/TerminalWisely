# MarkWisely clean writing controls implementation plan

> **For agentic workers:** Use the native implementation flow already specified in `AGENTS.md`. Each task follows test-first steps and checkbox tracking.

**Goal:** Simplify MarkWisely's writing chrome, keep file browsing on the left, show the current document outline on demand at the right, hide statistics by default, and store pasted clipboard images under a sibling `images/` folder.

**Architecture:** Add a MarkWisely-only leading control group to `DesktopAppWindow` without changing other desktop apps. Split the document outline into a right-side component, leaving the existing file tree and workspace search in the left sidebar. Handle clipboard image files in the shared Vditor editor and use the existing local/SSH filesystem APIs.

**Tech Stack:** React, TypeScript, Vditor, Zustand, Tauri invoke APIs, i18next, Vitest, Playwright.

**Spec:** User request in Codex conversation dated 2026-11-04.

## Global Constraints

- Keep Home and Hosts on the same MarkWisely UI and preserve local/SSH target isolation.
- Keep WYSIWYG as the default, preserve source view, multi-document dirty state, autosave, recovery, and transient save feedback.
- Pasted image files go to `images/<unique-name>` beside the current Markdown file and use a URL-encoded relative Markdown destination.
- Preserve the existing toolbar image upload behavior and existing Markdown compatibility-node round trip.
- Support English and Simplified Chinese UI copy.
- Do not introduce task or software name special cases; pass `node scripts/check-no-agent-hardcoding.mjs`.

## Review Focus

- Image paste without image clipboard data must retain the editor's normal paste behavior; the owning editor E2E asserts ordinary text paste still works.
- Repeated paste names must avoid overwriting existing files; the owning image path/helper test covers case-insensitive collisions.
- A missing `images/` directory must be created for both local and SSH documents; Home and Hosts E2E cover their respective filesystem APIs.
- Outline navigation must target the active editor/document and remain usable when the file sidebar is hidden; the owning UI E2E covers both behaviors.
- Opening a document must not reveal statistics, outline, or editor preferences by default; the owning Home E2E asserts initial visibility and menu contents.

---

## 要保住的旧行为

- Opening or switching a Markdown document continues to default to WYSIWYG; explicit Source mode still round-trips the active buffer without losing unsaved edits.
- Hide/show sidebar continues to preserve the folder root and current document; local and SSH workspaces remain isolated.
- Clicking a file-tree entry opens that document through the existing dirty-save protection; workspace search still searches Markdown beneath the selected root and remains cancellable.
- Save status remains absent on initial clean open, shows unsaved/saving/error states as before, and flashes Saved only after a successful write.
- Existing toolbar/context-menu image upload keeps its current destination and inserts a working relative image reference.
- Pasting plain text or non-image clipboard content continues to use Vditor's standard paste behavior.
- Import remains available only when Pandoc input formats are present and continues to confirm that importing replaces current document contents.

## 架构

- `src/components/desktop/DesktopAppWindow.tsx`: add an optional `headerLeadingActions` slot between the app mark and centered title; all current consumers remain on `headerActions`.
- `src/components/desktop/MarkWiselyWindow.tsx`: render icon-only Hide sidebar, Source, and dropdown controls in that order in the leading slot; remove the Editor preferences entry; add on-demand right Outline and Statistics toggles; clarify Import copy; compose a right outline panel.
- `src/components/desktop/MarkWiselySidebar.tsx` and `.css`: keep folder navigation, recent documents, and workspace search; remove outline state and markup.
- New `src/components/desktop/MarkWiselyOutlinePanel.tsx` and `.css`: display and filter headings from the active document, highlight the current heading, and navigate within the active editor.
- `src/components/preview/MarkdownWysiwygEditor.tsx`: intercept only clipboard image files in editable MarkWisely WYSIWYG, create sibling `images/` directory as needed, save through local or SSH filesystem APIs, and insert a relative reference.
- `src/lib/markdownImagePath.ts` and tests: add platform-aware path composition for the `images/` subdirectory and URL-encoded destination.
- `src/i18n/locales/{en,zh-CN}/tools.json`: add outline/statistics control labels and clarify the import action.
- `e2e/home-local-terminal-chat.spec.ts`, `e2e/host-desktop.spec.ts`, `docs/TEST_MATRIX.md`: cover local/remote clipboard pasting, left folder browsing, right outline toggling, hidden-by-default statistics, and the compact title controls.

## 设计

- Header controls sit immediately after the MarkWisely icon, before the centered filename. Their left-to-right order is Hide sidebar, Source, dropdown. All three are icon-only with localized tooltip and accessible label; window controls stay on the far right.
- The dropdown retains Open Markdown, Open Folder, Save, Save As, Export, and Pandoc Import (renamed to explain replacement). It no longer contains Editor preferences or duplicate sidebar/source controls. It includes Outline and Statistics visibility toggles.
- The left sidebar contains folder navigation, recents, and workspace search. Outline is hidden initially and opens as a right-side panel when toggled; heading filter and click-to-scroll remain available there. Hiding the left sidebar does not close the outline.
- Statistics are hidden on document open. Selecting Statistics in the dropdown reveals the existing word/character/line/reading-time summary; selecting it again hides the summary.
- Pasting clipboard image data writes files to a sibling `images/` folder and inserts `![filename](images/encoded-filename)` at the cursor. Existing files are not overwritten. Non-image paste proceeds unchanged. On write failure, the editor shows its existing inline Vditor error tip and does not insert a broken reference.
- Import remains a Pandoc-only menu action labeled “Import document (replace current content)” / “导入文档并替换当前内容”; the existing confirmation describes the destructive replacement before conversion.

## 任务

### Task 1: Split the outline from the file sidebar

**Files:**
- Create: `src/components/desktop/MarkWiselyOutlinePanel.tsx`
- Create: `src/components/desktop/MarkWiselyOutlinePanel.css`
- Modify: `src/components/desktop/MarkWiselySidebar.tsx`
- Modify: `src/components/desktop/MarkWiselySidebar.css`
- Modify: `src/components/desktop/MarkWiselyWindow.tsx`
- Test: `e2e/home-local-terminal-chat.spec.ts`, `e2e/host-desktop.spec.ts`

- [x] Add a Home E2E asserting the file sidebar has no outline section, the Outline menu toggle opens a right-side outline, clicking a heading scrolls the active editor, and hiding the left sidebar leaves the right outline visible.
- [x] Run the new Home test and confirm it fails because the outline is currently inside the left sidebar and no right-side toggle exists.
- [x] Extract the heading filter/current-heading/navigation UI into `MarkWiselyOutlinePanel`; render it on the right only while enabled and remove it from `MarkWiselySidebar`.
- [x] Run the new Home test and relevant existing sidebar/outline tests; confirm they pass.

### Task 2: Simplify MarkWisely title controls and menu

**Files:**
- Modify: `src/components/desktop/DesktopAppWindow.tsx`
- Modify: `src/components/desktop/MarkWiselyWindow.tsx`
- Modify: `src/components/desktop/MarkWiselyWindow.css`
- Modify: `src/i18n/locales/en/tools.json`, `src/i18n/locales/zh-CN/tools.json`
- Test: `e2e/home-local-terminal-chat.spec.ts`, `e2e/host-desktop.spec.ts`

- [x] Add E2E assertions for the leading icon order Hide sidebar → Source → dropdown, no visible text labels in the header controls, no Editor preferences item, and a clearly named Pandoc import action when available.
- [x] Run the new assertions and confirm they fail against the current right-aligned dropdown with sidebar/source/preferences in its menu.
- [x] Add the optional leading-actions slot; move the three icon controls there; remove preferences from this menu; retain Open/Open Folder/Save/Save As/Export and clarify the conditional Pandoc import label in English and Chinese.
- [x] Run Home/Hosts menu E2E and affected compact-window visual baselines; confirm they pass without changing other desktop app headers.

### Task 3: Hide statistics until requested

**Files:**
- Modify: `src/components/desktop/MarkWiselyWindow.tsx`
- Modify: `src/i18n/locales/en/tools.json`, `src/i18n/locales/zh-CN/tools.json`
- Test: `e2e/home-local-terminal-chat.spec.ts`, `e2e/host-desktop.spec.ts`

- [x] Add E2E assertions that clean open has no statistics, the Statistics menu toggle reveals the summary, and toggling it again hides it.
- [x] Run the assertions and confirm they fail because statistics currently render continuously.
- [x] Gate the existing statistics badge behind a default-off local visibility state and expose a menu checkbox/action to toggle it.
- [x] Run the new tests plus existing save-status and editor-flow tests; confirm they pass.

### Task 4: Paste clipboard images into sibling `images/`

**Files:**
- Modify: `src/lib/markdownImagePath.ts`
- Modify: `src/lib/markdownImagePath.test.ts`
- Modify: `src/components/preview/MarkdownWysiwygEditor.tsx`
- Modify: `e2e/home-local-terminal-chat.spec.ts`
- Modify: `e2e/host-desktop.spec.ts`

- [x] Add helper tests for composing `images/<name>` under POSIX and Windows Markdown paths and for encoding the relative destination; run them and confirm the new helper is missing.
- [x] Add Home and Hosts clipboard-paste E2E using image clipboard data; assert directory creation, written bytes under the current document's sibling `images/`, inserted Markdown reference, and that plain text paste still works. Run and confirm the paste behavior fails before implementation.
- [x] Implement a shared paste-image path that detects only `image/*` clipboard files, creates the local/remote images directory when absent, uses `uniquePasteImageName`, writes bytes via existing filesystem APIs, and inserts the encoded relative link. Preserve existing upload handler behavior.
- [x] Run the helper tests, Home/Hosts paste tests, and existing image upload/Markdown preview tests; confirm they pass.

### Task 5: Update the feature matrix and verify

**Files:**
- Modify: `docs/TEST_MATRIX.md`

- [x] Update the MarkWisely feature row for the icon-only leading controls, file-only left outline layout, optional right outline/statistics, clarified Pandoc import, and local/SSH clipboard image path.
- [x] Run `node scripts/check-no-agent-hardcoding.mjs` and `git diff --check`.
- [x] Run `./scripts/run-all-tests.sh`; completion requires the full passing output and the Home/Hosts UI paths above.

### Task 6: Keep the action dropdown inside the MarkWisely window

**Files:**
- Modify: `src/components/desktop/MarkWiselyWindow.css`
- Test: `e2e/home-local-terminal-chat.spec.ts`

- [x] Add an E2E assertion that the opened action menu stays fully within the MarkWisely window bounds; run it and observe failure with the current right-aligned placement.
- [x] Anchor the dropdown to the left edge of its control group so it opens into the available window area without clipping.
- [x] Run the focused menu E2E and full automated checks.

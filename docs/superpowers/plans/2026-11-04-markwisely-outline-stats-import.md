# MarkWisely outline, statistics, and import behavior

## 要保住的旧行为

- Opening a Markdown document still defaults to WYSIWYG and retains its document text and unsaved edits when switching views.
- Outline navigation still targets the active document and remains independent of the left file sidebar.
- Statistics remain derived from the active document and never cover the save-state indicator at narrow window widths.
- Pandoc import remains available only when input formats are detected; cancelling a picker/conversion leaves all open documents unchanged.
- Importing a source never overwrites the current Markdown document; the imported result is saved as and opened from a distinct Markdown path.
- Home and Hosts continue to share the same editor behavior while keeping local and remote document targets isolated.

## 架构

- `src/components/desktop/MarkWiselyWindow.tsx`: move outline toggle into `DesktopAppWindow`'s trailing header-actions slot, render statistics in the editor status area, and change Pandoc import to create/open a new Markdown file using the existing target-aware store and filesystem APIs.
- `src/components/desktop/MarkWiselyWindow.css`: position the compact statistics badge at the lower right beside the transient save state with responsive non-overlap behavior.
- `src/i18n/locales/{en,zh-CN}/tools.json`: remove obsolete statistics menu labels and shorten the Pandoc action label.
- `e2e/home-local-terminal-chat.spec.ts`, `e2e/host-desktop.spec.ts`, and `e2e/tw-e2e.ts`: assert the trailing outline control, status placement, and import-created document behavior using existing dialog and filesystem mocks.
- `docs/TEST_MATRIX.md`: record the updated MarkWisely controls and import semantics.

## 设计

- The title bar keeps the existing left-side Sidebar, Source, and dropdown controls. A standalone outline icon appears at the far right before native window controls; its tooltip and pressed state communicate whether the right outline panel is open.
- The dropdown contains file actions and conditional “Import document” only; outline and statistics are no longer menu actions.
- Document statistics appear as a quiet compact badge at the bottom-right. The save indicator remains transient and gets its own non-overlapping position/row; at narrow widths the statistics badge yields space or moves above the save badge.
- Choosing Import opens a source picker, converts the selected source, then opens the existing target-aware new-document form with the current folder and a same-name `.md` file prefilled. The user can change the folder with Home or Hosts' own picker. On confirmation the converted content is written to that new path and the new Markdown document becomes active. The current document remains open and byte-for-byte unchanged. Errors stay in the existing inline error area.

## 任务

### Task 1: Move Outline and statistics to the title/status areas

- [x] Update Home and Hosts E2E expectations for a trailing titlebar outline icon, no outline/statistics menu entries, visible lower-right statistics, and no stats/save overlap; run the changed tests and observe expected failures.
- [x] Render an accessible outline toggle in the trailing window header; remove the two obsolete menu toggles; show statistics in the lower-right status area with responsive separation from save status.
- [x] Run the focused Home and Hosts editor E2E coverage.

### Task 2: Import as a new Markdown document

- [x] Update the Pandoc import E2E to provide a save path, assert the active document becomes the new `.md`, and assert the previously open document is unchanged; run and observe expected failures.
- [x] Convert the selected source, ask for a destination `.md` path in the target-aware new-document form, create/open that file in the current local/SSH target, save imported content, and update English/Chinese labels and inline error handling.
- [x] Run focused Home and Hosts import coverage, including cancellation and unavailable Pandoc behavior where currently covered.

### Task 3: Update documentation and verify

- [x] Update `docs/TEST_MATRIX.md` for titlebar outline, lower-right statistics, and import-to-new-document behavior.
- [x] Run `node scripts/check-no-agent-hardcoding.mjs`, `git diff --check`, and `./scripts/run-all-tests.sh`; report any platform-only integration skipped by environment.

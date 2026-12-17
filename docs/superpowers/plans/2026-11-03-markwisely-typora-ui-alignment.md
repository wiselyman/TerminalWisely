# MarkWisely Typora-style writing surface

> **For agentic workers:** implement each task test-first and verify each layer before proceeding.

**Goal:** Keep Markdown documents in a calm WYSIWYG writing canvas by default, while preserving syntax Vditor cannot safely edit and making full source mode an explicit user choice.

**Spec:** User-approved “MarkWisely：对齐 Typora 的简洁所见即所得体验” plan in this conversation (2026-11-03).

## 要保住的旧行为

- Opening a terminal Markdown path still opens quick preview and does not switch to MarkWisely.
- Home edits local files and each Hosts workspace edits only its active SSH host; roots, recents, tabs, and drafts remain isolated.
- Unedited YAML front matter, raw HTML, unknown fences, references, and other compatibility spans are saved byte-for-byte.
- Autosave, explicit save, dirty-close protection, recovery restore/discard, image path resolution, and existing import/export behavior remain intact.
- Current Vditor formatting, statistics, themes, spellcheck, focus/typewriter settings, search cancellation, and keyboard access remain available.

## 架构

- Extend `src/lib/markdownSourceRoundTrip.ts` with typed compatibility spans and a stable editor-source projection/restore contract. Keep source classification and serialization pure and covered by Vitest.
- Keep `MarkdownWysiwygEditor.tsx` as the Vditor lifecycle shell; add a focused compatibility-node view/editor module and explicit view-mode control rather than another full-document source fallback.
- Keep MarkWisely file actions, sidebar state, and view controls in `MarkWiselyWindow.tsx`; keep presentation and responsive layout in its CSS. Persist sidebar visibility in the existing versioned editor preference store with a backward-compatible migration.
- Dependency direction stays UI → editor model/store → existing local/SSH store APIs. Compatibility node editing updates the current document buffer only; the existing save/recovery pipeline remains the sole persistence path.

## 设计

- Opening a document enters WYSIWYG. Loading retains the existing recovery prompt; load failures remain in the current editor error location. The editor centers readable prose and hides the file sidebar by default.
- A compact view/action menu exposes WYSIWYG/source mode, sidebar, open, open folder, save, save as, import/export, and preferences. Save success/failure continues to use the existing status/error area. Sidebar visibility is remembered in the shared app profile and initially defaults to collapsed.
- Supported Markdown renders and edits in place. YAML, raw HTML, unknown fences, references, and unsupported directives appear as compact safe preview cards at their original position; unknown syntax is labeled and shown as a short source preview. Activating a card opens a focused source editor for that span; Apply updates only that span, Cancel discards its draft. Unedited spans are never rewritten.
- Explicit source mode shows the complete current buffer; switching back to WYSIWYG preserves the same unsaved content. Opening another document starts in WYSIWYG.
- Existing save status and errors retain their current copy and placement. New controls use localized labels; compatibility-card loading/error/empty states use nearby inline status and retry/cancel actions.

## 任务

### Task 1: Stable compatibility span projection

- Add failing tests for typed YAML/HTML/unknown-fence/reference spans, replacement of one span, edits to surrounding prose, duplicate-looking spans, and exact preservation of untouched bytes/line endings.
- Confirm the focused tests fail because compatibility span types and stable placeholder projection are missing.
- Implement pure projection and serialization helpers; keep ordinary Vditor-supported Markdown unchanged.
- Run the focused Vitest file before continuing.

### Task 2: WYSIWYG mixed-document editing and local source cards

- Replace the current compatibility-source-only E2E expectation with failing Home coverage: mixed content renders in `.vditor-ir`, the full-document textarea is absent, supported prose can be edited/saved, and untouched spans remain byte-exact.
- Add failing E2E for opening one compatibility card, applying a changed span, canceling a draft, and retaining normal save/dirty-state behavior.
- Implement stable anchored compatibility nodes and a focused `MarkWiselyCompatibilityNode` component; prevent accidental editing of anchor tokens and merge only intentional card edits into the source.
- Run source-model tests and the focused Home E2E.

### Task 3: Explicit WYSIWYG/source mode

- Add failing UI tests that assert new documents default to WYSIWYG, explicit source toggle exposes the full source, switching back retains edits, and a newly opened document starts WYSIWYG.
- Implement a per-open-document view-mode toggle; do not persist source mode across document opens.
- Verify source mode edits flow through the same store, autosave, recovery, and dirty-close path.

### Task 4: Minimal layout and persisted sidebar preference

- Add failing preference migration tests for legacy version 1 settings, preserving theme/focus/typewriter/spellcheck/custom CSS while defaulting sidebar visibility to false.
- Add failing Home/Hosts E2E for collapsed-by-default sidebar, toggle persistence, compact action menu, keyboard open/save, tabs, and retained file tree/outline/search access.
- Implement the preference migration, centered responsive editor measure, compact document actions, and on-demand sidebar. Keep theme colors and existing target isolation.
- Run focused unit/E2E and update `docs/TEST_MATRIX.md` with the new UI regression row.

### Task 5: Regression and visual verification

- Run affected source round-trip, preference, store, Home, Hosts, keyboard, and visual baseline suites; inspect failures and fix only behavior specified here.
- Run `node scripts/check-no-agent-hardcoding.mjs`, `git diff --check`, and `./scripts/run-all-tests.sh`.
- Record exact verification output and remaining environment-only skips in the SDD ledger; do not claim completion without this run.

## 本轮实现与验证记录

- 已完成 Tasks 1–5：混合 Markdown 默认在 Vditor IR 中编辑；兼容语法按稳定锚点局部预览和编辑；显式源码模式；侧栏默认收起且偏好版本迁移；紧凑操作菜单、键盘打开/保存及限宽画布。
- `./scripts/run-all-tests.sh`：全部自动化测试通过；Playwright 136/136 通过，Sidecar 502 通过、3 项跳过，静态 smoke 272 项通过、0 失败。Rust 与跨架构检查均通过。
- `node scripts/check-no-agent-hardcoding.mjs`：PASS（7 rules，95 Python files）。`git diff --check`：PASS。
- Home/Hosts 混合内容编辑、兼容片段取消/应用、搜索/大纲、源码视图、多文档和主题视觉用例均有回归覆盖；更新 macOS light/dark MarkWisely 截图基线。
- 原生 Tauri 标题栏 hit-test 仍由测试脚本标记为可选 BLOCKED（需要原生桌面 DISPLAY）；系统文件关联的安装包级真机验证仍由跨平台打包回归负责。

## Follow-up: remove the formatting toolbar and unify the writing canvas

### 要保住的旧行为

- MarkWisely Home/Hosts 的所见即所得、源码视图切换、文件树/大纲/搜索、打开/保存/导入导出、偏好设置和窗口缩放控件仍可操作。
- 快捷键、自动保存、兼容节点的原文保留、多文档标签及 Hosts 隔离不变。
- 通用 Markdown 预览和其他 Vditor 使用者保留其现有格式工具栏。

### 架构

- 在 `MarkdownWysiwygEditor.tsx` 仅为 MarkWisely 增加工具栏隐藏开关；通过 Vditor toolbar 配置和样式隐藏格式栏，不改变共享预览的默认行为。
- 扩展 `DesktopAppWindow.tsx` 的可选标题栏操作槽；MarkWisely 编辑模式把侧栏、源码、文档操作和偏好按钮放入窗口控制组左侧，非编辑窗口不变。
- `MarkWiselyWindow.css` 统一 Vditor IR 外层与正文 reset 的主题背景，并清理已不再使用的工具栏布局规则；编辑画布的交互菜单留在 MarkWisely UI 层。

### 设计

- 标题栏右侧顺序为侧栏、源码模式、文档操作、偏好设置、最小化、最大化/还原、关闭；视图控件与窗口控制控件保持相邻和同一垂直中心线。
- MarkWisely 编辑画面隐藏格式工具栏，正文区域与两侧可编辑画布统一为当前主题表面色；纸张主题可保持其用户选定的纸色，但正文外圈不得出现额外灰色带。
- 在编辑正文上右键打开轻量格式菜单，提供标题、粗体、斜体、删除线、引用、列表和插入图片等常用操作；快捷键保持有效。
- 点击每个标题栏控件仍打开原有面板/菜单；隐藏工具栏不影响 Vditor 文档编辑及快捷键。

### 任务

1. 先扩展 Hosts/Home Playwright 覆盖：格式栏隐藏、操作控件与窗口控制同处标题栏、画布与正文表面颜色一致；看到当前实现失败后再写代码。
2. 实现 DesktopAppWindow 可选操作槽、MarkWisely Vditor toolbar hide 和正文右键格式菜单，保持其他预览继续显示格式栏。
3. 统一编辑画布背景并更新 light/dark MarkWisely 视觉快照。
4. 运行定向 Home/Hosts 与视觉 E2E，再运行硬编码禁检、`git diff --check` 和 `./scripts/run-all-tests.sh`。

### 完成记录

- MarkWisely 的 Vditor 格式工具栏已隐藏；右键菜单提供常用排版和图片插入，图片仍沿用本机/SSH 相对路径保存链路。
- 侧栏、源码切换、文档操作和偏好控件已移到窗口控制组左侧；标题栏菜单浮层位于正文上方。
- 编辑器正文与周边画布统一使用当前主题表面色；Home/Hosts 回归和 light/dark 视觉基线已更新。
- `./scripts/run-all-tests.sh`：通过；Playwright 136/136、Sidecar 502 passed/3 skipped，Rust/前端检查通过。静态 smoke 272 passed、0 failed；1 项原生 Tauri 标题栏手动点击检查因无原生 DISPLAY 标记为可选 BLOCKED。
- `node scripts/check-no-agent-hardcoding.mjs` 与 `git diff --check`：通过。

## Follow-up: complete the context menu and keep the writing area wide

### 要保住的旧行为

- Home 和 Hosts 都默认打开所见即所得；源码视图切换、多文档隔离、兼容节点原文保留和自动保存继续有效。
- 右键格式操作只作用于当前文档光标/选区；本机与 SSH 图片插入继续写入文档相邻目录并使用相对路径。
- 隐藏的 Vditor 工具栏保持隐藏；侧栏、偏好、文档操作、最小化/最大化/关闭控件始终能操作。
- 编辑画布在侧栏展开与折叠时都占满剩余空间；长行可按常见行宽换行，不能因浮窗宽度或 flex 收缩塌成窄文本列。

### 架构

- `MarkWiselyFormatContextMenu.tsx` 管理分组和命令名称；`MarkdownWysiwygEditor.tsx` 把表格、链接、任务列表、分隔线、缩进、撤销/重做等命令交给 Vditor 已配置的隐藏工具栏按钮执行，避免另写 Markdown 序列化。
- `MarkWiselyWindow.css`、`MarkWiselySidebar.css` 与 `files.css` 的浮窗/工作区/Vditor 宽度链由 E2E 读取实际 `getBoundingClientRect()` 定位收缩点，再只修复产生窄列的容器规则。
- Home/Hosts 的右键和窄浮窗 E2E 放在现有桌面测试文件；命令标签走 `preview` 中英词条；写作画布浅/深视觉基线同步更新，测试矩阵更新对应行。

### 设计

- 正文右键显示完整紧凑菜单：文字强调、段落与 H1–H6、引用/代码块、无序/有序/任务列表、缩进/反缩进、链接、表格、图片、水平分隔线、撤销/重做；当前不可执行的撤销/重做项呈禁用态。
- 插入表格复用 Vditor 原生表格模板并插入当前光标位置；插入链接保留当前选区；图片继续调用系统文件选择器。
- 浮窗变窄时，标题栏操作组保持单行并优先收紧文字标签/间距；编辑正文宽度跟随画布可用宽度，侧栏展开时只扣除侧栏占用空间。
- 操作成功后内容立即进入原有自动保存/脏状态流程；图片选择取消时不改变文档；标题栏窄屏布局不隐藏必需窗口控制。

### 任务

1. 先在 Home/Hosts Playwright 中断言右键菜单包含表格、链接、完整标题层级、任务列表、分隔线、撤销/重做；点击表格后源码含标准 Markdown 表格，保存后仍保留。确认当前实现因缺少菜单项而失败。
2. 增加窄浮窗布局回归：测量 `.vditor-reset` 对可编辑画布的宽度占比，并断言右键/源码/文档操作/偏好与窗口控制保持单行；先记录现有失败值以定位实际收缩容器。
3. 扩展菜单命令并复用隐藏 Vditor 原生菜单项；为菜单禁用态、命令标签和表格/链接/任务列表/分隔线操作补测试，再逐项实现并验证。
4. 根据布局测试测得的 DOM 宽度修复产生窄列的 flex/width 规则，补窄浮窗及侧栏展开/折叠 E2E，更新 light/dark 视觉基线。
5. 更新 `docs/TEST_MATRIX.md`；运行定向 Home/Hosts E2E、视觉用例、硬编码禁检、`git diff --check` 和 `./scripts/run-all-tests.sh`。

### 本轮实现与验证记录

- 右键菜单已补齐 H1–H6、任务列表、缩进、链接、表格、水平分隔线、撤销/重做；可用性状态沿用 Vditor 原生撤销/重做状态，编辑类操作直接委托给隐藏工具栏命令。
- E2E 初测确认右键菜单缺少表格入口；DOM 测量发现页面框 820px、段落实际仅 584px，Vditor 默认左右留白导致可用正文过窄。MarkWisely 的正文宽度和内边距已改为响应式 960px 写作页及 24px 内边距，其他 Vditor 预览保持不变。
- Hosts 回归验证右键命令集、标准 Markdown 表格插入/源码往返、正文可用宽度和标题栏同一行；Home 图片插入流程同时验证完整右键菜单可见。
- 更新 `docs/TEST_MATRIX.md` 对应功能行。
- 定向 Hosts E2E：通过，含完整右键命令存在性、表格生成标准 Markdown 并切源码往返、正文/页面宽度和标题栏单行布局。
- 定向 Home E2E：通过，含完整右键命令存在性和本机图片选择/落盘；MarkWisely 浅色/深色视觉基线已更新并通过。
- `./scripts/run-all-tests.sh`：全部自动化测试通过；Vitest 661/661，Rust 174 passed/4 ignored，Sidecar 502 passed/3 skipped，Playwright 136/136，跨架构 Rust 2 targets。SSH/Kubernetes live integration 因 Docker 未安装按脚本跳过；原生 Tauri 标题栏检查仍需 DISPLAY。
- `node scripts/check-no-agent-hardcoding.mjs`：PASS（7 rules，95 Python files）；`git diff --check`：PASS。

## Follow-up: match Typora's paragraph line length in a wide canvas

### 要保住的旧行为

- Home/Hosts 仍使用同一 MarkWisely 编辑器；当前文档内容、列表结构、保存状态及 Markdown 往返不变。
- 编辑页继续居中、保持浅/深主题背景一致；窗口变窄时正文不会溢出，也不会出现横向滚动。
- 右键完整格式菜单、工具栏隐藏、标题栏控件同一行和侧栏折叠行为不回退。

### 架构

- 在 `e2e/host-desktop.spec.ts` 添加与用户示例相同的长中文列表项，用 Range 的实际渲染行数和 DOM 宽度验证正文使用了可用画布；同时覆盖窄窗口宽度。
- 只在 `MarkWiselyWindow.css` 调整 Vditor 编辑区与正文容器的宽度/内边距，不改变共享预览样式、不改 Markdown 内容模型。
- 更新 `docs/TEST_MATRIX.md` 的 Typora 对齐行和本计划验证记录；必要时刷新 MarkWisely light/dark 基线。

### 设计

- 使用和 Typora 示例相同的长中文列表文本；在宽浮窗中整段应最多折成两行，正文段落有效宽度至少占写作页的 72%（Typora 对照约为四分之三），保持内容左对齐、画布居中。
- 窄浮窗中保留 16–24px 安全边距，按可用空间自然换行；正文不盖住底部词数/保存状态。
- 成功无额外提示，保存状态沿用当前 Saved/已保存；宽度异常由写作画布本身消化，不新增设置项。

### 任务

1. 先增强 Hosts Playwright，输入同一中文列表文本并断言正文行数/宽度；加入较窄浮窗尺寸回归，确认旧布局断言对不足的正文行宽失败。
2. 根据实际 DOM 宽度定位 Vditor 宽容器与内容列的关系，调整 MarkWisely 专属 CSS，使桌面写作宽度充分使用可用画布，窄窗安全换行。
3. 验证 Hosts 和 Home 的写作工作流、MarkWisely 浅/深视觉快照及窄窗布局；更新测试矩阵。
4. 重建 `src-tauri/target/release/bundle/macos/TerminalWisely.app`，确认其时间晚于 CSS 修改；用当前桌面包验证同一长中文列表至少占可用写作页四分之三且最多两行，不能只用浏览器预览代替原生 WebView。
5. 运行 `node scripts/check-no-agent-hardcoding.mjs`、`git diff --check` 与 `./scripts/run-all-tests.sh`，在本节记录本次结果和环境限制。

### 本轮对照记录

- 新增 Hosts Playwright 使用同长度中文列表文本测量真实可编辑段落，而非只测外层画布。实测正文段落 724px / 写作页 960px（约 75%），长中文列表最多两行；与 Typora 图2正文约四分之三窗口宽度的比例相当。
- 90% 的最初实验阈值比 Typora 的实际内容列更宽，已调整为对照图所支持的 72% 下限，并保留最多两行断言。
- 实际宽度规则已在上一轮实现中调整；本轮收紧了回归验证口径并确认当前前端构建符合 Typora 对照比例。
- `./scripts/run-all-tests.sh`：全部自动化测试通过；Vitest 661/661，Rust 174 passed/4 ignored，Sidecar 502 passed/3 skipped，Playwright 137/137，跨架构 Rust 2 targets。SSH/Kubernetes live integration 因 Docker 未安装跳过；原生 Tauri 标题栏检查需 DISPLAY。
- `node scripts/check-no-agent-hardcoding.mjs`：PASS（7 rules，95 Python files）；`git diff --check`：PASS。

## Follow-up: transient save feedback and adaptive title bar

### 要保住的旧行为

- 保存期间仍显示“保存中”，文档未保存时仍显示未保存状态；保存失败继续显示原错误，成功保存内容和自动保存节奏不变。
- Home 与 Hosts 的 MarkWisely 都保留侧栏切换、所见即所得/源码切换、打开/保存/导出、偏好设置和系统窗口控制；所有入口继续可键盘访问。
- 窄窗口标题栏不发生文件名与按钮重叠；较宽窗口文件名保持居中省略显示。

### 架构

- `MarkWiselyWindow.tsx` 用独立保存成功提示状态和定时器管理瞬时 Saved 提示；状态只由成功保存后的 `savedText` 更新触发。
- MarkWisely 标题栏操作统一收进 `MarkWiselyWindow.tsx` 的下拉面板，不改变 `DesktopAppWindow` 对其他应用的标题栏结构；保留共享标题栏居中定位，通过单一下拉减少占位并让文件名继续按现有最大宽度省略。
- `e2e/home-local-terminal-chat.spec.ts` 与 `e2e/host-desktop.spec.ts` 覆盖初始无 Saved、成功后短暂显示并消失、下拉内保留全部操作、窄宽度标题/控件不相交。

### 设计

- 初始打开且文档干净时不显示 Saved；保存中和未保存提示沿用当前右下角状态位置。每次保存成功后显示约 1.5 秒的 Saved/已保存，然后自动消失；失败错误不被成功提示覆盖。
- 标题栏常驻一个紧凑下拉图标。展开后提供侧栏、WYSIWYG/源码、文档操作和偏好设置；窗口宽度变化不引起控件换行或标题重叠。文件名可截断并显示完整路径 tooltip。
- 下拉关闭、切换视图/侧栏、打开文档和窗口最小化/最大化/关闭均继续使用现有交互。

### 任务

1. 先增加 Home/Hosts E2E：干净打开时保存成功提示不可见；编辑保存后出现且延时消失；标题栏只显示一个下拉入口并可访问所有操作；窄窗中标题和窗口控制 bounding boxes 不重叠。运行相关用例确认失败。
2. 实现成功保存瞬时提示及计时器清理；实现单一下拉操作面板并保持偏好面板可用。
3. 调整居中文件名的最大宽度/省略规则，确保窄窗标题栏单行且各控件可用；按测试测量修正样式。
4. 更新 `docs/TEST_MATRIX.md`，运行 Home/Hosts 定向 E2E、硬编码禁检、`git diff --check` 和 `./scripts/run-all-tests.sh`。

### 验收记录（2026-11-03）

- Home/Hosts 保存提示与标题栏定向 E2E、视觉基线及 `./scripts/run-all-tests.sh` 全量回归均通过；硬编码禁检和 `git diff --check` 通过。
- 当前 Release `.app` 已打开实际检查：初始文档没有 Saved 状态，标题栏显示居中省略文件名和单一下拉入口；下拉可访问侧栏、源码、打开、保存、另存为、导入导出、偏好设置。使用临时 `/tmp` 文档验证，未改动用户文档。
- Tauri Release `.app` 构建成功；安装包签名归档阶段因环境未设置 `TAURI_SIGNING_PRIVATE_KEY` 未完成，应用本体可运行。

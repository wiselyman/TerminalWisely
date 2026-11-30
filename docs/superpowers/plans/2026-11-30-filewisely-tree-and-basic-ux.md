# FileWisely 文件树与基础体验修复 Implementation Plan

> **For agentic workers:** 按任务逐项执行，每项先写会失败的测试。不把计划或实现交给 Codex 审查。

**Goal:** 让 FileWisely 左侧文件树完整显示且状态稳定，并修掉统一工作台里最基础的体验缺陷，使 0.1.4 能通过验收。

**Architecture:** 树的路径判定与标签合并各抽成一个纯函数模块；`EditorWiselyTree` 只负责渲染和交互，`FileWiselyWindow` 持有预览标签与树宽度。不涉及 Sidecar、Agent、Rust。

**Tech Stack:** React、TypeScript、Zustand、CodeMirror、Vitest、Playwright。

## Global Constraints

- 不硬编码：不加软件名单、场景正则或任务特判；文件类型仍由 `fileWiselyViewForPath` 的通用分类决定。
- 本机与 SSH 各用自己的 target 和已有会话，不新建连接。
- 每项任务：失败测试 → 看到失败 → 最少实现 → 这一层测试通过 → 一个提交。
- 现有 `data-testid` 不改名。
- 完成前跑 `node scripts/check-no-agent-hardcoding.mjs` 和 `./scripts/run-all-tests.sh`。
- 只在 `main` 提交，作者 Yunfei Wang，不带 Cursor 署名，不提交工作区里原有的未跟踪文件。

## 复现结论（2026-11-30，E2E 假数据，1280×720，深色主题）

截图确认的问题：

- 标题栏文档标签是浅灰底、文字几乎看不见（`EditorWiselyWindow.css` 用了没有定义的 `--surface-2` 等变量，落到浅色回退值）。
- 文本编辑器在深色主题下是白底，工具栏的查找和保存按钮是两个浅色方块。
- 树里的长文件名被省略号截断，文件图标被挤小；树宽只能靠窗口底部一个小角调整。
- Markdown 视图顶部有两行零散按钮（侧栏开关、源码、菜单一行，大纲开关单独一行）。
- 欢迎页有“打开 Markdown”和“打开文本或源码文件”两个入口，后者还要再进一层。

读代码发现、由各任务的失败测试确认的问题：

- 切换活动文件时树整棵重建，手动展开的目录收起，滚动归零。
- 活动文件不滚动到可见区域。
- 隐藏文件没有开关；没有上一级、选择文件夹、刷新；目录级错误显示在树顶部，空目录无提示。
- 已有文档标签时点 PDF 或图片会被弹回原文档；预览没有标签。

核对后修正的一项：

- 原以为 Markdown 视图自带的侧栏与文件树重复、应当去掉。核对发现该侧栏默认关闭，由标题栏按钮打开，并且承载 Markdown 工作区的快速打开与全文搜索（多条 E2E 覆盖）。去掉会丢功能，所以保留侧栏和开关，只整理按钮排布。

## 要保住的旧行为

- 打开文件后，树展开到该文件所在目录，对应行带 `is-active`。
- 点 `editorwisely-tree-toggle` 隐藏树，再点恢复，恢复后高亮仍在活动文件上。
- 文本文件：多标签、切换、关闭、未保存关闭确认、自动保存、查找、另存为、编码与换行信息不变。
- Markdown：WYSIWYG 与源码切换、大纲、侧栏搜索、导入导出、恢复草稿、自动保存不变；`markwisely-window-header-tools` 里按钮顺序仍是侧栏开关、视图切换、文档菜单。
- 关闭混合标签后焦点留在同类型文档上。
- 没有其他文档时，从树里点 PDF 或图片显示预览，树保持可见；加载失败显示错误原文。
- 本机 Home 用本机文件接口，SSH 用当前会话的 `list_remote_directory`，不发起新连接。
- 经系统打开的 Markdown 最大化显示，文本文件以普通窗口显示。

## 架构

- 新增 `src/lib/fileWiselyTree.ts` 与 `fileWiselyTree.test.ts`：从 `EditorWiselyTree.tsx` 搬出 `chooseTreeRoot`、`directoryNamesBetween`、路径归一化、排序，新增 `treeRootForActivePath(currentRoot, roots, activePath)`：活动文件在当前根内返回当前根，在根外才换根。
- `src/components/desktop/EditorWiselyTree.tsx`：只留渲染与交互。根只在挂载、换 target、活动文件落在根外、用户主动换根时重新列目录。头部按钮、目录级状态、滚动到活动行都在这里。
- 新增 `src/lib/fileWiselyTabs.ts` 与 `fileWiselyTabs.test.ts`：把文本、Markdown、预览三类合并成一个标签列表，并给出关闭某个标签后的下一个活动路径。
- `src/components/desktop/FileWiselyWindow.tsx`：持有预览标签列表、树宽度（存 localStorage）、欢迎页“打开文件”选择器；去掉按 `view` 回写 `activePath` 的 effect，改为只在对应 store 的活动文档变化时跟随。
- `src/components/desktop/MarkWiselyWindow.tsx`（685 行，本次不拆分）：嵌入模式下把大纲开关并入同一行工具栏；欢迎页“打开”在嵌入模式下交给 FileWisely。
- `src/components/desktop/MarkWiselyFilePicker.tsx`：`fileFilter` 增加 `"all"`，标题用 `fileWisely.openFile`。
- 样式只改 `FileWiselyWindow.css` 与 `EditorWiselyWindow.css`，颜色全部改用 `tokens.css` 里已定义的 `--tw-*` 变量。不动全局 `desktop.css`。
- 测试假数据：`src/e2e/tauriCoreMock.ts` 增加隐藏文件过滤、可种目录、可让指定目录列举失败。
- 依赖方向：组件 → `lib` 纯函数 → 无；store 不依赖组件。

## 设计

- 树头部一行：根目录名（悬停显示完整路径），右侧四个图标按钮：上一级、选择文件夹、显示隐藏文件、刷新。
- 树列表：文件名完整显示，行宽随内容，列表可横向和纵向滚动。打开或切换文件后高亮行滚动到可见位置，已展开的其他目录保持原样。
- 树与内容之间有一条可拖动的分隔条，宽度 180px 到窗口宽度的 60%，折叠再展开、重开窗口后保持。
- 目录加载中在该目录下显示“加载中…”；失败显示错误原文；为空显示“空文件夹”。
- 标题栏标签在深浅主题下都清晰可读，活动标签有明显区分。PDF 和图片打开后也有标签，可切换、可关闭。
- 文本编辑区随主题变色。内容区顶部只有一行紧凑工具栏。
- 欢迎页：“新建 Markdown”“打开文件”和最近文件。“打开文件”弹出一个选择器，列出全部文件，选中后按类型进入文本、Markdown 或预览。最近文件合并文本与 Markdown，按最近打开排序。
- 文案：新增 `editor.treeParent`、`editor.treeChooseFolder`、`editor.treeRefresh`、`editor.treeEmpty`、`editor.treeResize`、`fileWisely.openFile`、`fileWisely.closePreview`，中英文都补。

## Tasks

### Task 1：树状态稳定

**Files:** 新增 `src/lib/fileWiselyTree.ts`、`src/lib/fileWiselyTree.test.ts`；改 `src/components/desktop/EditorWiselyTree.tsx`、`src/e2e/tauriCoreMock.ts`、`src/e2eBootstrap.ts`、`e2e/tw-e2e.ts`、`e2e/home-local-terminal-chat.spec.ts`。

- [x] Vitest：`treeRootForActivePath` 在根内保持根、在根外换到最长匹配根或父目录。
- [x] Playwright：展开目录 A，再从树里打开目录 B 下的文件，A 仍是 `aria-expanded="true"`。
- [x] 看到两条测试失败。
- [x] 实现并通过。提交。

### Task 2：树完整显示

**Files:** `EditorWiselyTree.tsx`、`EditorWiselyWindow.css`、`FileWiselyWindow.tsx`、`FileWiselyWindow.css`、`e2e/home-local-terminal-chat.spec.ts`。

- [x] Playwright：长文件名的名称元素 `scrollWidth <= clientWidth`；200 个文件的目录里经系统打开最后一个，高亮行在树的可视区内；拖动 `filewisely-tree-resizer` 后树变宽，折叠再展开宽度不变；树底部不超出窗口。
- [x] 看到失败，实现并通过。提交。

### Task 3：树头部操作与目录状态

**Files:** `EditorWiselyTree.tsx`、`EditorWiselyWindow.css`、`src/i18n/locales/{en,zh-CN}/tools.json`、`tauriCoreMock.ts`、E2E。

- [x] Playwright：上一级、选择文件夹、刷新各自生效；打开隐藏文件开关后出现点文件；空目录显示“Empty folder”；失败目录在该目录下显示错误。
- [x] 看到失败，实现并通过。提交。

### Task 4：预览不被弹回，并有标签

**Files:** 新增 `src/lib/fileWiselyTabs.ts`、`src/lib/fileWiselyTabs.test.ts`；改 `FileWiselyWindow.tsx`、`e2e/host-desktop.spec.ts`。

- [x] Vitest：标签合并顺序、关闭后的下一个活动路径。
- [x] Playwright：先开文本，再点 PDF，预览保持可见且其标签选中；点回文本标签回到编辑器；关闭 PDF 标签回到文本。
- [x] 看到失败，实现并通过。提交。

### Task 5：主题与内容区工具栏

**Files:** `EditorWiselyWindow.tsx`、`EditorWiselyWindow.css`、`FileWiselyWindow.css`、`MarkWiselyWindow.tsx`、E2E、视觉基线。

- [x] Playwright：深色主题下 `editorwisely-editor` 背景不是白色，活动标签文字与背景对比度不低于 4.5；Markdown 视图里侧栏开关、视图切换、文档菜单、大纲开关的 `top` 相同；文本视图里查找与保存按钮在同一行。
- [x] 看到失败，实现并通过。必要时更新 `markwisely-editor-*` 基线。提交。

### Task 6：欢迎页一步打开

**Files:** `FileWiselyWindow.tsx`、`MarkWiselyWindow.tsx`、`MarkWiselyFilePicker.tsx`、文案、E2E。

- [x] Playwright：欢迎页点 `markwisely-open-document`，选择器里能直接看到并选中文本文件进入编辑器、选中 Markdown 进入 Markdown 视图；最近文件里两类都有。改写依赖 `filewisely-open-text` 两步流程的用例。
- [x] 看到失败，实现并通过。提交。

### Task 7：收口

- [x] 浅色与深色、窗口化与最大化截图，逐张看过。
- [x] 更新 `docs/TEST_MATRIX.md` 的 FileWisely 行与 `docs/HANDOFF.md`。
- [x] `node scripts/check-no-agent-hardcoding.mjs` PASS，`./scripts/run-all-tests.sh` 全部 PASS。
- [x] 提交并推送 `main`。

## 实现说明

- Markdown 侧栏默认关闭，里面是工作区快速打开和全文搜索，已有 E2E 覆盖，因此保留侧栏和它的开关，只把大纲开关并入同一行。
- 树头部按钮复用已有的 `localFs.goUp`、`markwisely.chooseFolder`、`localFs.showHidden`、`localFs.hideHidden`、`localFs.refresh`、`localFs.empty`。新增文案是 `editor.treeResize`、`fileWisely.openFile`、`fileWisely.closePreview`。
- 深色主题下编辑区发白、标签对比度不足，是复现后补进 Task 5 的。

## 不在这次范围

- 不打 `v0.1.4` tag；发版说明与 CHANGELOG 仍是合并前的口径，验收通过后另行改写。
- 不拆分 `MarkWiselyWindow.tsx`；不做树的键盘导航、右键菜单、新建或重命名。
- 真机 SSH 主机上的表现只有假数据覆盖；本机没有 Docker，SSH 集成测试会被脚本跳过。

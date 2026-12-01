# FileWisely Chrome 文档页签

> **For agentic workers:** 按本文件实现。不要提交。

**Goal:** FileWisely 文档页签外观接近当前 Chrome：活动页签顶边圆角、底边与内容区齐平并共用内容底色。页签占原来的标题栏那一条，不再在标题下另加一行。关闭 Markdown 页签时，Vditor 还没准备好也不能抛错打断关闭。

**Architecture:** 可见页签只有 `FileWiselyWindow` 的统一条。文本编辑器在 `showTabs` 时用同一套 `.editorwisely-tab`。样式只改 `EditorWiselyWindow.css` 与 `FileWiselyWindow.css`，颜色只用已有 `--tw-*`。

**Tech Stack:** React、现有 `DesktopAppWindow`、Vitest 样式契约、Playwright。

## Global Constraints

- 不提交、不推送、不打标签、不改 git config，提交信息里不出现 Cursor 署名。
- 不改 `*.plan.md`，不跑 `scripts/generate-i18n-locales.mjs`。这次不加新文案。
- 不新做颜色 token，不写内联十六进制。
- 不加拖拽排序、页签分组、新建页签加号。
- 不改 `LocalFsIcons.tsx`、`FileTypeIcon.tsx`、`fileTypeIcon.ts`、`fileTypeIconData.json` 和图标生成器。
- 不改预览隔离和空状态文案。改文件前先重读。
- 不杀端口 1420。全量测试用 `E2E_PREVIEW_PORT=1421 ./scripts/run-all-tests.sh`。

## 要保住的旧行为

- 点页签仍切换文档。点关闭仍关闭该页。右键菜单仍能关闭左侧、右侧和全部。
- 页签上的文件类型图标仍是现有 `LocalFsEntryIcon`，EPUB 页签里仍有 `[data-file-icon="file-type-epub"]`。
- 未保存标记仍是可见的 `●`。无障碍名称仍是文件名。
- 页签很多时条内变窄，不出现横向滚动条。少页签时单个页签仍不超过 220px。
- 手动保存、运行按钮、查找条、目录重读、远程图片和 PDF 只在 FileWisely 页签、电子书和 Office 阅读都不改行为。
- MarkWisely 自己的 `markwisely-document-tab` 不改。FileWisely 嵌入它时 `showTabs` 仍是 false，统一条已经盖住文本和 Markdown。

## 架构

- `FileWiselyWindow` 把 `filewisely-document-tabs` 放回 `headerLeadingActions`，占标题栏同一条，不作为正文里的第二行。
- `EditorWiselyWindow` 在 `showTabs` 时同样把 `.editorwisely-tabs` 放回 `headerLeadingActions`。FileWisely 嵌入时 `showTabs` 为 false，不会出现第二行页签。
- 页签形状在 `EditorWiselyWindow.css` 的 `.editorwisely-tab`。条高贴着标题栏底边，不另设 36px 正文行。`FileWiselyWindow.css` 只负责：有页签时去掉标题栏底边线，并把标题占位压成 0，让页签吃掉标题和窗口按钮之间的宽度。
- `flushPreviewEditor` 在编辑器回调抛错时返回 null。Vditor 的 `getValue` 在转换器未就绪时（`VditorIRDOM2Md`）不得把关闭打断。
- 不新增页签组件。

## 设计

复用现有桌面窗口：标题行仍是 `DesktopAppWindow` 的图标、FileWisely 名称和最小化/最大化/关闭。页签就在这一行的底边上，编辑区高度与页签还在标题栏时相同。

- 页签条在标题行内部贴底，不另占一行。底色透明，标题栏自己的 `--tw-surface-2` 就是条的底。
- 每个页签同高，只有顶边圆角（`--tw-radius-md`），底边为 0。未活动页签底色透明、字色 `--tw-fg-muted`，悬停才用 `--tw-hover`，不是一块实心胶囊。
- 活动页签底色 `--tw-bg`，与内容区相同，底边贴住下方工作区，四周没有 `border: 1px` 的盒子。左右下角用内容底色的反向圆角接到内容区。
- 文件名左侧保留类型图标。未保存仍显示 `●`。`title` 是完整文件名。
- 关闭是页签右侧的 `×`。未活动且未悬停时字色透明，占位不变，所以行不跳动。活动页签、悬停或键盘焦点时字色恢复。最窄仍能放下图标和关闭。
- 条 `overflow: hidden`，页签 `flex: 1 1 0`，`min-width: 48px`，`max-width: 220px`。

## 任务

1. 在 `src/lib/chromeContract.test.ts` 写会失败的断言：活动页签是 `background:var(--tw-bg)`、`border-radius` 以 `0 0` 收尾、没有 `border:1px` 和 `accent-muted`；未活动页签 `background:transparent`；条是 `align-items:flex-end` 且 `overflow:hidden`；关闭按钮默认 `color:transparent` 且样式表里不再 `display:none`；FileWisely 与 Editor 的页签不在 `headerLeadingActions` 里，页签按钮有 `title={name}`。跑 `npm test -- --run src/lib/chromeContract.test.ts`，先看到失败。
2. 改两处标记和两处样式，让上述断言通过。更新 `e2e/filewisely-workspace.spec.ts` 的多页签收缩和 EPUB 图标断言，以及 `e2e/host-desktop.spec.ts`、`e2e/home-local-terminal-chat.spec.ts` 里「页签在标题栏垂直居中、位于窗口按钮左侧、最大化后在标题栏控件里」的布局断言：页签在标题行之下，活动页签底边贴住工作区。
3. 只在 `docs/TEST_MATRIX.md` 的 FileWisely 行补上这条页签变化，并挂上 `chromeContract.test`。
4. 跑 `node scripts/check-no-agent-hardcoding.mjs` 和 `E2E_PREVIEW_PORT=1421 ./scripts/run-all-tests.sh`。不提交。

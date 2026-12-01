# FileWisely Office 页签保持与幻灯片布局

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 切走再回到已打开的 Word、PowerPoint、Excel 页签时，不重新拉取、不重新解析、不闪加载，阅读位置还在；PowerPoint 当前页在内容区里按比例居中，不裁切，底下不留一条空带。

**Architecture:** 预览槽今天只在 `view === "preview" && activePath` 时挂上 `FileWiselyDocumentPreview`。一切走，组件卸载；`OfvReadonlyPreview` 再次挂载时把 `src` 清掉并重新交给 `FileViewer`，于是 docx、pptx、xlsx 都会整份重载。改为所有已打开的预览路径都保持挂载，非当前页用样式藏起来。幻灯片阅读器按文件像素盒（pptx 约 1280×720，二进制 ppt 上限 960px）顶对齐，只按宽度缩放，所以高窗底下空出一条，窄窗则被裁切。内容区把幻灯片舞台拉满窗口底部，再用同一套 contain 计算把当前页放进舞台。

**Tech Stack:** React、现有 `@open-file-viewer` 只读预览、Vitest、`FileWiselyWindow.css`。

## Global Constraints

- 不提交、不推送、不打标签、不改 git config，不写 Cursor 署名。
- 不改 `*.plan.md`，不重新生成 i18n。这次不新增文案。
- 不调用 LibreOffice，不另开 SSH。
- 不用文件名正则特判 docx 或 PPT。已打开的预览页签一律保持实例；幻灯片布局只认阅读器节点（`.ofv-pptx-viewer`、`.ofv-ppt-binary-slide`）和已有的 `slides` 阅读面。
- 阅读进度仍在本机 `localStorage` 键 `filewisely.reading-progress.v1`。不写到远程磁盘。
- 不改 Chrome 页签条、预览隔离、文件类型图标。
- 不增加本计划没有列出的行为。
- 本轮不提交。

---

## 要保住的旧行为

- 手动保存、脚本运行按钮、文件类型图标、页签右键菜单、页签变窄仍在。
- EPUB 仍铺满窗口底部。图片、PDF、电子书、压缩包的打开方式不变。
- Word、Excel 的页面和表格阅读方式不变。这次只改幻灯片在内容区里的盒子。
- 阅读进度仍按主机记在 `filewisely.reading-progress.v1`。关闭页签仍卸载该预览。
- 每台桌面的预览路径互不影响。远程预览仍走现有 preview 缓存，切页不重新 `openPreview`。
- 空状态仍用 `empty-state`。工具栏和幻灯片页码角标还在。
- 用户保存或显式换了一个新路径时可以重新加载。仅仅切换页签不行。

## 架构

- `src/lib/fileWiselyOfficeKeep.ts` 决定哪些预览路径保持挂载，并计算幻灯片 contain 盒子。不按扩展名分支。
- `src/components/desktop/FileWiselyKeptPreviews.tsx` 按路径挂住每个已打开预览。`FileWiselyWindow` 不再用「只有当前预览才渲染」的条件。远程状态按路径各自订阅。
- `FileWiselyDocumentPreview` 在 `surface === "slides"` 时给框架加上 `filewisely-slides`，并用 `ResizeObserver` 调用 contain。Word 和 Excel 不走这条。
- 舞台高度、居中、取消 960px 上限写在 `src/components/desktop/FileWiselyWindow.css`，只作用在 `.filewisely-slides`。

## 设计

- 打开 docx、pptx 或 xlsx 后切到别的页签再回来：同一阅读器实例还在，没有加载句，滚动位置不变。
- 当前幻灯片在内容区里尽量大，保持宽高比，水平垂直居中。不按文件原始像素顶在左上角，也不被裁掉。舞台铺到窗口底部，幻灯片下方不再单独空出一条。
- 多页时可以滚动到下一页。页码角标和原有工具栏还在。

## 任务

### Task 1: 保持已打开的预览

**Files:**
- Create: `src/lib/fileWiselyOfficeKeep.ts`
- Create: `src/components/desktop/FileWiselyKeptPreviews.tsx`
- Modify: `src/components/desktop/FileWiselyWindow.tsx`（只替换预览渲染，不动页签条）
- Modify: `src/components/desktop/FileWiselyWindow.css`
- Test: `src/lib/fileWiselyOfficeKeep.test.ts`

**Interfaces:**
- Produces: `keptPreviewMounts(paths: readonly string[], activePath: string | null, showPreviews: boolean): { path: string; visible: boolean }[]`
- Produces: `FileWiselyKeptPreviews` props `paths`, `activePath`, `showPreviews`, `renderPath`

- [ ] **Step 1: 写会失败的测试**

切到另一个页签再回来，同一个 office 节点还在，`scrollTop` 不变，加载回调只发生一次。docx、pptx、xlsx 都在这份列表里，实现里不出现扩展名特判。

- [ ] **Step 2: 跑测试，看到失败**

Run: `npx vitest run src/lib/fileWiselyOfficeKeep.test.ts src/lib/fileWiselySlideLayout.test.ts`

Expected: 模块不存在，或窗口源码还没有 `FileWiselyKeptPreviews`。

- [ ] **Step 3: 最小实现**

`keptPreviewMounts` 返回每一个已打开路径；只有 `showPreviews && path === activePath` 时 `visible`。窗口用该列表渲染，隐藏项 `display: none` 但仍挂载。关闭页签会从 `paths` 去掉，从而卸载。

- [ ] **Step 4: 这一层测试通过**

### Task 2: 幻灯片放进内容区

**Files:**
- Modify: `src/lib/fileWiselyOfficeKeep.ts`
- Modify: `src/components/desktop/FileWiselyDocumentPreview.tsx`
- Create: `src/components/desktop/useOfficeSlideContain.ts`
- Modify: `src/components/desktop/FileWiselyWindow.css`
- Test: `src/lib/fileWiselyOfficeKeep.test.ts`
- Test: `src/lib/fileWiselySlideLayout.test.ts`

**Interfaces:**
- Produces: `containedSlideBox(paneWidth, paneHeight, slideWidth, slideHeight)` → `{ width, height, offsetX, offsetY } | null`
- Produces: `fitOfficeSlides(root, paneWidth, paneHeight): void`。宽或高不是正数时不改样式。
- Consumes: pptx 列表结构 `[data-slide-index] > div > div[style width/height]`，二进制幻灯片 `--ofv-ppt-aspect`。

- [ ] **Step 1: 写会失败的测试**

1280×720 放进 800×400：盒子不超过舞台，宽高比不变，不再是 1280×720。960×540 放进 1400×800：宽度大于 960，用舞台而不是 960 上限。800×900 里垂直偏移大于 0。舞台 CSS 有 `height: 100%`、`max-height: none`、`justify-content: safe center`。页码节点还在。

- [ ] **Step 2: 看到 CSS 断言和 contain 断言失败**

- [ ] **Step 3: 最小实现**

contain 取 `min(paneWidth / slideWidth, paneHeight / slideHeight)`。pptx 改显示盒和 `transform: scale`，记住原始像素，避免第二次把缩放后的尺寸当成原稿。二进制幻灯片按 `--ofv-ppt-aspect` 写宽高。CSS 让 `.filewisely-slides` 里的舞台拉满并居中，二进制幻灯片 `min-width: 0`、`max-width/max-height: 100%`。`useOfficeSlideContain` 只在 `surface === "slides"` 时测量；测量到 0（页签隐藏）就不改。`--ofv-office-zoom` 不是 1 时不覆盖用户缩放。

- [ ] **Step 4: 这一层测试通过**

### Task 3: 矩阵与全量

- [ ] 只在 `docs/TEST_MATRIX.md` 的 FileWisely 行补上：已打开的 Word、PPT、Excel 切页不重载；PPT 当前页在内容区按比例居中且不裁切。测试名加上 `fileWiselyOfficeKeep.test` 与 `fileWiselySlideLayout.test`。
- [ ] `node scripts/check-no-agent-hardcoding.mjs`
- [ ] `E2E_PREVIEW_PORT=1421 ./scripts/run-all-tests.sh`，不杀 1420。
- [ ] 不提交。

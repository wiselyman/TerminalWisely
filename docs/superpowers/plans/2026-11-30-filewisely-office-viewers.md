# FileWisely Office 阅读器

> **For agentic workers:** 按任务实现。先看到测试失败，再写刚好让它通过的代码。

**Goal:** Word、PowerPoint、Excel 在 FileWisely 里按网页 Office 的版式阅读（页面、表格、图片、幻灯片比例、列宽）。切到别的页签时阅读器离开文档；再回来使用已经读入的字节，不重新读文件，也不出现加载句。

**Architecture:** `@open-file-viewer` 的 `officePlugin` 会在 `docx-preview`、`@aiden0z/pptx-renderer` 和 SheetJS 之上再套一层自制排版：Word 常落到 Mammoth 或文本框拼页，图片和表格被 `max-width: 100%` 压扁；幻灯片被改字体和宽向缩放；Excel 表格 `min-width: 100%` 且最高只有视口的 72%。OOXML 改为直接用这三个库，从本机或现有预览缓存的字节渲染。`.doc` / `.ppt` / `.xls` 以及 ODF、RTF 没有可靠的浏览器版式渲染器，用现有 `empty-state`。PDF、图片、EPUB、压缩包仍走 OFV。已打开的预览只挂当前可见的那一个；字节留在内存，幻灯片和 Word 的已渲染节点在离开文档后停放，不留在 `document` 里。

**Tech Stack:** `docx-preview`、`@aiden0z/pptx-renderer`、`xlsx`（`@stackline/xlsx`）、现有 Vitest 与 `FileWiselyWindow.css`。

## Global Constraints

- 不提交、不推送、不打标签、不改 git config，不写 Cursor 署名。
- 不改 `*.plan.md`，不重新生成 i18n。不新增文案；失败和未支持沿用 `fileWisely.loadingPreview`、`fileWisely.waitingPreview`、`fileWisely.unsupportedPreview`。
- 不上传到第三方，不启动 LibreOffice，不另开 SSH，不处理 Kindle DRM。
- 不改主机预览隔离、Chrome 页签条、Dock 字形、文件类型图标。不改 `LocalFsIcons.tsx`、`FileTypeIcon.tsx`、`fileTypeIcon.ts`、`fileTypeIconData.json`。
- 阅读位置仍在本机 `localStorage` 键 `filewisely.reading-progress.v1`，按主机区分。不把进度写成远程文件。
- 不杀端口 1420。已有全量套件在跑时不再开第二套。
- 不用任务特判或软件白名单。格式只按已有扩展名集合选择阅读器。

---

## 要保住的旧行为

- 文本、Markdown、图片、PDF、EPUB、压缩包的打开方式不变。图片和 PDF 的页签还在；文本页签激活时 `filewisely-native-pdf` 不在文档里。
- 每台桌面的预览路径互不影响。远程文件仍走现有 `openPreview` 缓存，切页签不再次 `openPreview`。
- 阅读进度仍按主机记在 `filewisely.reading-progress.v1`。
- 空状态仍用 `empty-state` 和 `--tw-*`。页签条、目录树、查找条、脚本运行按钮不变。
- 关闭页签会丢掉该文件的内存字节和停放节点。只是切走不会。
- `chromeContract` 的标题栏占位仍是 flex-basis 0，不改布局去迎合空格被删掉的字符串。

## 架构

- `src/lib/officePackage.ts` 把 OOXML 包分成 word / slides / sheet，其余办公扩展名是 unsupported。列宽、页面缩放和表格 DOM 是纯函数。
- `src/lib/officeRender.ts` 用 `docx-preview`、`PptxViewer`（`fitMode: "none"`，再按内容区 contain）和 SheetJS 把字节画进调用方拥有的节点。
- `src/lib/previewByteCache.ts` 按主机和文档路径记住字节，并停放已经画好的节点。节点不在 `document` 里。
- `FileWiselyKeptPreviews` 只挂 `visible` 的预览。`FileWiselyDocumentPreview` 在 `shown === false` 时返回 `null`。
- `OfvReadonlyPreview` 在已经有字节时把 `ArrayBuffer` 交给 `FileViewer`，不再 `convertFileSrc`。底部预览条不传字节时仍用原来的地址。
- 幻灯片 contain 仍由 `fitOfficeSlides` 计算。选择器加上 `.filewisely-pptx`。

## 设计

- 打开 docx：白纸页面、表格和图片保持库给出的尺寸，页面按内容区宽度缩放并保持比例，可纵向滚动。短于窗口时在内容区里居中。图片用浏览器对象地址，不先整份转成 Base64。Word 的脚本不带上 Excel 库。
- 打开 pptx：渲染器自己按内容区等比放置。它给整页套的 CSS scale 会在 WebKit 里先被裁切框切掉，文字只剩一角；放进页面后改成同等比例的 zoom，文字留在页内。先画出前面几页，其余页和图片等滚到时再画。
- 打开 xlsx：用 `@js-preview/excel` 的表格画布显示，保留填充色、字体、边框、合并单元格和列宽。不再把单元格收成纯文本表格。工作表铺满内容区。
- 打开 doc、ppt、xls、odt、ods、odp、rtf、wps：内容区是现有的未支持空状态。
- 从 PDF、docx 或 pptx 切到文本再回来：阅读器曾离开文档；没有「正在加载」；不再读那份字节。

## 任务

### Task 1: 字节缓存与卸下不可见阅读器

**Files:**
- Create: `src/lib/previewByteCache.ts`
- Test: `src/lib/previewByteCache.test.ts`
- Test: `src/lib/fileWiselyOfficeKeep.test.ts`
- Modify: `src/components/desktop/FileWiselyKeptPreviews.tsx`
- Modify: `src/components/desktop/FileWiselyDocumentPreview.tsx`
- Modify: `src/components/preview/OfvReadonlyPreview.tsx`
- Modify: `src/components/desktop/FileWiselyWindow.tsx`

- [ ] 会失败的测试：同一键读两次只调用一次读取；隐藏预览的节点不在文档里；再显示不增加读取次数，且文本是 ready 而不是 loading。
- [ ] 看到失败后再实现。

### Task 2: 三个 OOXML 阅读器

**Files:**
- Create: `src/lib/officePackage.ts`
- Create: `src/lib/officeRender.ts`
- Create: `src/components/preview/OfficePackagePreview.tsx`
- Create: `src/components/preview/usePreviewBytes.ts`
- Modify: `src/lib/fileWiselyOfficeKeep.ts`
- Modify: `src/components/desktop/useOfficeSlideContain.ts`
- Modify: `src/components/desktop/FileWiselyWindow.css`
- Test: `src/lib/officePackage.test.ts`
- Test: `src/lib/fileWiselySlideLayout.test.ts`
- Test: `src/lib/fileWiselyOfficeKeep.test.ts`

- [ ] 会失败的测试：docx 选项保留宽高；xlsx 两列宽不同且表格宽度是列宽之和；幻灯片页高等于内容区高度并居中；Word 滚动区 `justify-content: safe center`；工作表没有 `min-width: 100%`。
- [ ] 看到失败后再实现。

### Task 3: 契约、矩阵、检查

- [ ] `chromeContract` 接受去掉空格后的 `flex:000`，不改那条 flex。
- [ ] 只扩展 `docs/TEST_MATRIX.md` 的 FileWisely 行。
- [ ] `node scripts/check-no-agent-hardcoding.mjs`
- [ ] 没有另一套全量在跑时，才跑 `E2E_PREVIEW_PORT=1421 ./scripts/run-all-tests.sh`。
- [ ] 不提交。

# FileWisely 新建文件、目录收起与 Markdown 宽度

## 要保住的旧行为

- 打开已有 Markdown 仍进入 Markdown 编辑；文本和源码仍进入文本编辑；PDF 和图片仍预览。
- 非嵌入的 Markdown 新建流程仍创建 Markdown 文档。
- 目录树的上一级、选择文件夹、隐藏文件和刷新仍在树头部右侧。
- 收起后再展开，树宽度和高亮文件不变。

## 架构

- `fileWiselyCreateKind` 放在 `src/lib/fileWiselyRouting.ts`，只复用现有文件分类。
- 欢迎页按钮和空最近文件文案在嵌入的 `MarkWiselyWindow` 中按 FileWisely 文案显示。创建时 Markdown 走原 store，文本和源码创建空文件后交给 `onOpenFile`。
- 收起按钮从窗口右上角移到 `EditorWiselyTree` 头部左侧；树收起时按钮留在工作区左上角。
- Markdown 正文不再用 960px 上限。编辑器在容器变化和系统窗口 `onResized` 时把宽度设回 100%。

## 设计

- 欢迎页主按钮是「新建文件」。名称可以用 `.txt`、`.md`、`.cpp` 等常见文本或源码后缀。PDF 和图片名称会提示不能新建。
- 最近文件为空时写「打开过的文件会显示在这里。」
- 收起目录的按钮在树标题左侧，位于根目录名之前。
- 系统窗口变大后，Markdown 正文宽度跟随编辑区，图片不超过正文宽度。

## 任务

- [x] 先写会失败的分类测试和 Playwright 断言。
- [x] 实现新建文件、按钮位置和正文宽度。
- [x] 跑硬编码禁检和全量测试。

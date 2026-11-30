# FileWisely 目录树图标与常见开发文件高亮

> 已确认的实现计划。按任务先写会失败的测试。不修改 Cursor 计划文件。

## 要保住的旧行为

- 目录行仍是展开箭头加文件夹图标；点文件、展开目录、活动行高亮、长文件名滚动不变。
- `requirements.txt`、`notes.unknown`、普通 `.txt` / `.log` 仍是纯文本，不套 CMake 或其他语言。
- 已有高亮不回退：`.hpp` / `.cpp` 仍是 C++，`Makefile`、`Dockerfile`、`Dockerfile.*`、`.json`、Markdown 保持现在的语言。
- PDF、图片仍走预览，不因为图标改动被送进文本编辑器。

## 架构

- 语言判断仍只在 `src/lib/editorWiselyText.ts` 的 `editorLanguageForPath`。先认完整文件名，再认扩展名。`CMakeLists.txt` 必须在 `.txt` 之前命中。
- 高亮解析仍在 `src/lib/editorWiselyLanguages.ts`。CMake 使用已经安装的 `@codemirror/legacy-modes/mode/cmake`，不新增依赖。
- 图标仍用 `EditorWiselyTree.tsx` 里现有的文件行，把所有文件共用的 Lucide `FileText` 换成 `LocalFsEntryIcon`。目录行不动。
- 图标分类与语言表对齐。不新写一套图标，不新增颜色。

## 设计

源码和 CMake 是代码图标，JSON 是配置图标，Markdown 是文本图标。打开 `CMakeLists.txt` 后状态栏语言为 `cmake`。

## 任务

- [x] 失败测试：语言判断、CMake 高亮、图标分类。
- [x] 实现语言表、解析器、图标分类，树文件行改用 `LocalFsEntryIcon`。
- [x] Playwright 断言 `vision_pipeline.cpp` 带 `is-code`，更新 `docs/TEST_MATRIX.md`。
- [x] 硬编码禁检和 `./scripts/run-all-tests.sh`。只在 `main` 提交这次改动。

# MarkWisely zoom layout repair

## 要保住的旧行为

- 打开 MarkWisely 文档时，编辑器仍显示完整 Markdown 文本并可编辑。
- 切换窗口最大化与还原后，Markdown 标题、段落和列表仍按可读的横向宽度排版。
- 隐藏或显示文件侧栏时，编辑区继续占满剩余宽度。

## 架构

- E2E 回归放在 `e2e/home-local-terminal-chat.spec.ts`，复用现有 MarkWisely 桌面窗口流程。
- 根因确认后，修复落在 `src/components/desktop/MarkWiselyWindow.css` 或 `src/components/preview/MarkdownWysiwygEditor.tsx` 的尺寸同步逻辑；不改文档存储和 Markdown 转换。
- 用可见编辑器的几何尺寸断言检测容器宽度与正文排版宽度，避免绑定窗口缩放实现细节。

## 设计

- 用户打开文档后可通过窗口标题栏的最大化/还原按钮切换尺寸。
- 成功时正文保持正常横向排版；加载、失败状态及文案不变。

## 任务

1. 增加 E2E 回归：连续多次最大化和还原，断言编辑器正文宽度合理、标题文本不逐字换行，并保留文档原文。
2. 运行该用例确认当前实现失败，再依据尺寸数据定位是 flex 布局还是 Vditor 宽度同步导致正文压窄。
3. 对根因做最小修复，并重复运行回归用例。
4. 更新 `docs/TEST_MATRIX.md` 对应行，运行硬编码检查及 `./scripts/run-all-tests.sh`。


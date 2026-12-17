# Files Preview Tabs in the Titlebar

## 要保住的旧行为

- 当前打开文件仍在 Files 预览窗口显示，点击其他文件标签切换当前内容，不丢失未保存修改。
- 关闭单个标签仍关闭对应文件；关闭最后一个文件仍关闭预览窗口。
- 最小化后仍可从预览 Dock 切换标签、关闭标签和恢复窗口。
- Markdown 的目录树/大纲入口、源码/WYSIWYG 切换、保存和窗口控制继续可用；其他文件类型的搜索与预览行为不变。

## 架构

- 标签组件落在 `src/components/PreviewDock.tsx`，供浮动预览标题栏与最小化 Dock 复用，交互继续调用 `previewStore`。
- `src/components/PreviewPanel.tsx` 移除当前文件名标题并在窗口标题栏显示当前会话的文件标签；最小化状态仍使用 `PreviewDock`。
- 样式落在 `src/styles/files.css`，标签在窄窗口内横向滚动，并为标题栏操作按钮保留空间。
- Playwright 回归更新 `e2e/preview-markdown-wysiwyg.spec.ts`，覆盖标题栏位置、文件切换/关闭、最小化恢复及原有 Markdown 控件。

## 设计

- 打开 Files 预览时，标题栏左侧显示当前连接已打开文件的标签，不再单独显示文件名标题；标签名显示文件名，悬停时可查看完整路径。
- 标签点击切换文件，标签关闭按钮关闭该文件；活动标签有清晰选中态和未保存标记。
- 窄窗口标签横向滚动，标题栏右侧窗口操作保持可见。
- 最小化后标签回到屏幕底部 Dock，Dock 的恢复入口和原交互保留。
- 标签加载和保存状态显示在对应标签上；错误仍在预览内容区显示。

## 任务

1. 先更新 Playwright 回归，验证预览标签位于标题栏、文件名标题消失、切换与关闭行为保留，以及最小化后 Dock 仍可恢复；看到测试失败。
2. 抽取可复用文件标签条，接入预览标题栏；仅最小化时保留底部 Dock。
3. 调整标题栏标签布局与窄窗口滚动，验证 Markdown 与非 Markdown 预览不回归。
4. 运行定向 Playwright、硬编码禁检和 `./scripts/run-all-tests.sh`。

## 验证结果

- Playwright 定向验证通过：单标签显示、文件切换、标签关闭、最小化后 Dock 恢复，以及 Markdown 树/大纲与尺寸变化行为。
- Files 预览两种主题的视觉快照已更新为标题栏标签布局。
- `node scripts/check-no-agent-hardcoding.mjs`：通过。
- `./scripts/run-all-tests.sh`：全部自动化测试通过（147 项 Playwright）；原生 Tauri 标题栏 hit-test 为可选 smoke 项，未运行。

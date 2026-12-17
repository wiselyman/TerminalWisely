# Responsive preview canvas

## 要保住的旧行为
- 标签切换、Markdown 编辑保存、侧栏与大纲仍正常。
- 右上角窗口最大化还原仍可用。

## 架构
- files.css 限定预览窗口正文和工具栏的响应式内边距。
- 根据 App 已有 platform-macos/window-fullscreen 状态控制交通灯留白。
- MarkdownWysiwygEditor.tsx 移除重复编辑器 fullscreen 控件。

## 设计
- 原生全屏无交通灯时工具按钮靠左。
- 小窗口正文与工具栏使用可用宽度，保留适度边距。
- 仅窗口右上角负责最大化还原。

## 任务
- 修正样式及重复按钮，运行预览测试、硬编码检查和全量检查。

# Markdown Directory Tree and Outline

## 要保住的旧行为

- MarkWisely 打开 Markdown 文档时仍保持现有编辑内容、文件操作、会话隔离和保存行为。
- MarkWisely 目录树和大纲仍可分别显示/隐藏；目录树打开其他 Markdown 文件时仍在当前工作区打开。
- Files Markdown 预览仍保持当前预览、源代码切换、编辑、保存、文件链接跳转和同会话预览标签行为。
- 非 Markdown 预览不显示 Markdown 目录树或大纲控件。

## 架构

- MarkWisely 标题栏入口继续由 `src/components/desktop/MarkWiselyWindow.tsx` 管理；目录树沿用 `MarkWiselySidebar`。
- Files 的入口和侧栏布局落在 `src/components/PreviewPanel.tsx`，复用 `MarkWiselySidebar` 的 Markdown 文件过滤与目录浏览能力，并使用当前预览目标、会话和文件父目录。
- 大纲列表复用 `MarkWiselyOutlinePanel` 与 `markWiselyOutline` 解析逻辑；将滚动目标改为由调用方提供，以支持两个 Markdown 编辑器。
- MarkWisely 工作区的侧栏状态继续使用已有偏好；Files 预览窗口新增组件内独立开关状态，侧栏和大纲初始均收起。

## 设计

- 用户在任一 Markdown 窗口标题栏点击左侧目录图标，显示仅含 Markdown 文件和文件夹的左侧树；点击文档在当前窗口/会话打开。
- 用户点击右侧大纲图标，显示当前文档标题列表；点击标题后滚动到对应标题。
- MarkWisely 保留现有偏好行为；Files 预览切换失败时沿用现有错误提示，树列表加载失败时在侧栏内显示错误，空树时显示明确空状态。
- 非 Markdown 文件不显示这两个入口；隐藏任一侧栏不会改变文档内容或活动文件。
- Files Markdown 窗口最大化/恢复尺寸后，编辑器使用可用宽度，不残留窄列布局；右下角不显示蓝色直角装饰，保留窗口拖拽调整尺寸能力。

## 任务

1. 为 Files Markdown 预览增加标题栏目录树/大纲按钮和侧栏交互的 Playwright 回归；验证新用例先失败。
2. 使大纲导航目标可配置，补充组件或纯逻辑回归，确保能定位 MarkWisely 和 Files 预览的标题；验证用例先失败。
3. 在 Files Markdown 预览接入当前目录的 Markdown 树和大纲；保持 MarkWisely 现有入口、会话与保存行为。
4. 修复 Markdown 预览尺寸变化后的编辑区宽度，并移除右下角蓝色装饰但保留透明拖拽命中区；先添加对应 E2E 回归并确认失败。
5. 运行相关前端/E2E 检查、`node scripts/check-no-agent-hardcoding.mjs` 与 `./scripts/run-all-tests.sh`；检查计划内界面路径。

## 验证结果

- Files Markdown 树/大纲、非 Markdown 控件隐藏、窗口最大化/还原宽度和无蓝色角标：Playwright 定向用例通过。
- Files 预览两种主题的视觉快照已更新，MarkWisely 现有写作面板视觉快照保持不变并通过。
- `node scripts/check-no-agent-hardcoding.mjs`：通过。
- `./scripts/run-all-tests.sh`：全部自动化测试通过；原生 Tauri 标题栏 hit-test 仍是仓库标记的可选手动 smoke 项。

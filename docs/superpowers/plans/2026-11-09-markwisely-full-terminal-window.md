# 内部 App 最大化覆盖 TerminalWisely 窗口

## 要保住的旧行为

- MarkWisely、Files、Processes 等内部 App 最大化后内容随窗口缩放，并保留最大化标题栏控件。
- 还原后窗口回到原 Desktop 工作区位置和尺寸，工作区、左侧导航及状态栏恢复显示。
- MarkWisely 的文件侧栏显隐仍由自身控件控制，外部左上角导航折叠按钮不改变其状态。
- 所有 Desktop 应用使用一致的最大化范围，不露出 Terminal、连接列表或底部状态栏。
- MarkWisely 连续最大化/还原后正文与编辑器容器宽度比例保持稳定，长标题不得按单字纵向折行。

## 架构

- `DesktopAppWindow.tsx` 的普通与最大化浮窗都继续 portal 到 Desktop surface，避免绕过 Desktop 的 Dock、尺寸和层级约束；不为单个 App 建立特判。
- `desktop.css` 在现有通用 `desktop-app-chrome-mode` 状态下，把 Desktop 父面板从标题栏下沿扩展到 TerminalWisely 窗口左右和底部边界，使内部 `inset: 0` 最大化真正覆盖整个应用内容区。
- `App.tsx` 继续只使用任一内部 App 最大化的通用状态；CSS 同时隐藏左侧导航和底部状态栏，并将主体切为单列，还原后自动恢复。
- `e2e/host-desktop.spec.ts` 分别验证 MarkWisely、Files、Processes 的最大化边界及还原行为。
- `MarkdownWysiwygEditor.tsx` 的尺寸观察负责在容器反复缩放时同步 Vditor 布局；Playwright 对连续切换后画布宽度和长标题折行数作断言。

## 设计

- 点击任一内部 App 的最大化后，内容覆盖 TerminalWisely 的应用内容区，包括左侧导航和底部状态栏；系统/原生窗口标题栏仍保留，App 控件显示在 TerminalWisely 标题栏。
- 加载/最大化期间由 MarkWisely 编辑器占满可用区域；失败时沿用现有窗口状态，不弹新提示。
- 还原时回到原 Desktop 工作区浮窗，导航、底栏和 Dock 恢复。
- 每次最大化状态改变后，编辑画布跟随实际可见容器宽度；长标题保持正常横向排版。

## 任务

- [x] 更新 Hosts Playwright 最大化用例：断言 MarkWisely、Files、Processes 浮层覆盖整个应用内容区且导航/状态栏被覆盖；当前工作区局部最大化应失败。
- [x] 建立统一的 Desktop 父面板全窗口扩展行为；所有浮窗仍保留在 Desktop surface。
- [ ] 增加并修复 MarkWisely 连续最大化/还原后编辑器布局退化的回归用例。
- [x] 更新 `docs/TEST_MATRIX.md`，运行定向测试、硬编码禁检和 `./scripts/run-all-tests.sh`。

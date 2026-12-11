# Files 打开 Workbench：收起树 + 窗口错开

## 要保住的旧行为

- Dock 点开 Workbench：左侧树默认仍展开（欢迎页可浏览）。
- Files 双击打开文件仍进 Workbench / 编辑器，内容可读可编。
- 已有、位置不同的 Workbench 浮窗不被强行拽回中心。

## 架构

| 落点 | 改动 |
|------|------|
| `src/lib/fileWiselyOpen.ts` | 标记「Files 打开意图」：收起树；必要时相对 Files 错开 frame |
| `src/lib/desktopWindowFrame.ts` | `cascadeDesktopFrame` / `framesNearlyEqual` |
| `src/components/desktop/FileWiselyWindow.tsx` | 消费打开意图 → `setTreeOpen(false)` |
| 单测 + `e2e/local-fs.spec.ts` | 契约与 Files 双击回归 |

## 设计

1. Files 双击文件 → Workbench 前置，**树收起**（标题栏 ⊟ 仍可展开）。
2. 若 Files 有 frame，且 Workbench 尚无 frame 或与 Files 几乎重合 → Workbench 向右下错开一格（约 56px），不完全盖住 Files。
3. Dock 打开 Workbench：树仍默认展开，不强制错开。

## 编码任务

### Task 1: 失败单测

- [x] `cascadeDesktopFrame` 相对 source 偏移且可 clamp。
- [x] `requestFileWiselyOpen` 置 collapsed 偏好，并在 Files 有 frame 且重合时写错开 frame。
- [x] 见红。

### Task 2: 接线

- [x] 实现 frame 辅助 + `fileWiselyOpen` + `FileWiselyWindow` 收树。
- [x] 改 `e2e/local-fs.spec.ts`：Files 双击后树收起、两窗不完全重合。
- [x] 单测/E2E 绿。

### Task 3: 收口

- [ ] `./scripts/run-all-tests.sh` 全绿。

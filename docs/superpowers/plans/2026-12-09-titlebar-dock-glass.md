# 标题条真正像 Dock 的玻璃

## 要保住的旧行为

- 内容区（列表/编辑器/终端）保持不透明可读。
- Files 工具条仍 `--tw-surface` 分层。
- 最大化/贴格几何与 Dock 行为不变。
- 暗色同样走透明壳 + 标题 glass。

## 架构

- `files.css`：浮窗壳 `background: transparent`，去掉壳上 blur；`.preview-panel-head` 用 Dock glass。
- `desktop.css`：`.desktop-app-window-head.preview-panel-head` 抄 Dock glass+blur；body 实色不动。
- `shellMaterialContract.test.ts`：锁透明壳、标题 glass、body surface。

## 设计

壳透明；标题条 `background: var(--tw-glass)` + `backdrop-filter: blur(var(--tw-chrome-blur)) saturate(1.35)`。

## 编码任务

### Task 1: 失败契约

- [ ] 壳 transparent、无壳级 blur；头 `--tw-glass` + saturate；body surface。
- [ ] 见红。

### Task 2: 接线

- [ ] 改 CSS；契约绿；baseline。

### Task 3: 收口

- [ ] `./scripts/run-all-tests.sh` 全绿。

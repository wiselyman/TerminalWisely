# 浮窗标题玻璃可见

## 要保住的旧行为

- 暗色主题材质语义不变（仍用同一套 glass / titlebar token）。
- 浮窗内文件列表、编辑器、终端等内容面保持不透明可读；工具条仍分层（`--tw-surface`）。
- 最大化 / 贴格结构、圆角收方、Dock 行为不变。
- chrome / shell 契约继续闸门；visual baseline 按可见玻璃更新。

## 架构

- `files.css`：覆盖只留 `.local-fs-panel` 实色；`.preview-float-window` 保留 glass 外壳。
- `desktop.css`：`.desktop-app-window-body` 实色 `--tw-surface`。
- `shellMaterialContract.test.ts`：锁外壳 glass、禁止 float+panel 共用 surface 覆盖；body 实色。

## 设计

标题条透过玻璃壳看到 stage，内容区不透。最大化/贴格外壳仍可用 glass，body 不透明。

## 编码任务

### Task 1: 失败契约

- [ ] 不得再出现 `.preview-float-window` 与 `.local-fs-panel` 共用 `background: var(--tw-surface)`。
- [ ] 首段 `.preview-float-window` 仍含 glass / glass-border / blur。
- [ ] `.desktop-app-window-body` 含 `background: var(--tw-surface)`。
- [ ] 见红。

### Task 2: 接线

- [ ] `files.css` 拆覆盖；`desktop.css` body 实色。
- [ ] 契约绿；visual baseline 更新。

### Task 3: 收口

- [ ] `./scripts/run-all-tests.sh` 全绿。

# 浅色玻璃分层（方案 C）

## 要保住的旧行为

- 暗色主题 titlebar / 顶栏 / Dock / 浮窗材质不变。
- 桌面浮窗结构、贴格、Dock、Files 导航能力不变；只改浅色材质与 Files 工具条分层。
- chrome / shell 材质契约继续闸门；浅色 visual baseline 按新观感更新。

## 架构

- `tokens.css`：浅色 `--tw-titlebar-bg` / `--tab-strip-bg` 改为半透明 rgba。
- `files.css`：标题条继续 titlebar 玻璃；toolbar 改 `--tw-surface`；Files 头高 28px。
- `desktop.css`：浮窗头继续 titlebar + blur。
- `shellMaterialContract.test.ts`：锁玻璃 rgba、禁止实心平涂、toolbar 不得共用 titlebar 底色。

## 设计

1. 浅色 `--tw-titlebar-bg: rgba(196, 204, 214, 0.72)`；`--tab-strip-bg: rgba(186, 196, 206, 0.78)`。
2. `.local-fs-toolbar` / `.local-desktop-files-toolbar` 用 `--tw-surface` + `--tw-border` 底边。
3. 去掉 Files `.has-visible-title` 的 36px，与 compact 28px 对齐；保留 “Files” 文案。
4. 暗色不动。

## 编码任务

### Task 1: 失败契约

- [ ] 改写 shell 材质测：浅色 titlebar/tab-strip 为 rgba；禁止 `#d8dde3` / `#d2d7dd`；禁止近白 `rgba(246, 248, 251)`；toolbar 不再 `background: var(--tw-titlebar-bg)`。
- [ ] 见红。

### Task 2: token + 分层接线

- [ ] 改 `tokens.css` 浅色两值；改 `files.css` 拆 head/toolbar、头高 28px。
- [ ] 契约绿；visual baseline 更新。

### Task 3: 收口

- [ ] `./scripts/run-all-tests.sh` 全绿。

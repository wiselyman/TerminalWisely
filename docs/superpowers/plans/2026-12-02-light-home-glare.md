# Light 眩目的补丁

## 要保住的旧行为

- 深色主题 token 不变；`--tw-surface: #ffffff` 在浅色仍用纯白卡片，文字色 `--tw-fg` 与链接/强调蓝不变，视觉快照除亮度外不改布局。
- 分组标题密字行、计数 pill、卡片平整、无玻璃毁伤仍成立；拖放目标、hover/focus 显隐、改名/删除语义不变。
- 图标按钮未 Hover 时不抢焦点，焦点态仍走 `--tw-focus-ring` 单边描边。

## 架构

- 落点：`src/styles/tokens.css` 仅改 `[data-theme="light"]` 一段，不开新 token、不改组件布局。
- 契约锁：`src/lib/shellMaterialContract.test.ts` 与 `src/lib/chromeContract.test.ts` 先把新浅色值写死，看到失败再改 token；`e2e/ui-visual-baselines.spec.ts` 对应的 `lightCanvas` 断言同步。

## 设计

- 把浅色底从蓝白 `#eef2f7` 下压到近中性灰 `#e6e9ec`，并约降 5% 亮度；`--tw-bg` 与 `--tw-surface-2`、`--tw-border` / `--tw-border-strong` 同步压深去蓝偏。
- Home 目录白卡片靠加深描边浮出，不用阴影，不加新色；New host/New group 未 Hover 时同为平整描边，炫耀色只留在 Hover/focus。
- 点击路径不变：Home → 目录 → New host/New group → 卡片打开。

## 任务

1. 失败契约（shellMaterial + chromeContract 的新 token 值），看到 RED。
2. 实现浅色降档（canvas/bg/surface-2/border/border-strong/tab-strip/scrollbar 写进 tokens）。
3. 更新视觉基线并跑全量 `./scripts/run-all-tests.sh`。

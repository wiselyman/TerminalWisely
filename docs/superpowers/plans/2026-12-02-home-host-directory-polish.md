# Home 主机目录视觉优化

## 要保住的旧行为

- 主机点击仍打开既有 SSH Desktop；`connectSaved` 与凭据提示不变。
- `startEntityPointerReorder` 拖放仍可用：同组排序、跨组归入；空分组整区为投放目标，`data-entity-group-id` 契约不变。
- `New host` 仍复用既有 SSH 创建表单，`New group` 仍创建默认名分组；分组改名/删除、主机编辑/删除仍仅 hover/focus 显示，Ungrouped 无分组管理按钮。
- 分组删除后主机仍归入 `__ungrouped__`；排序仍由 entity layout store 持久化；`data-testid` 不变。
- 加载句与空态继续使用既有 `homeDirectoryLoading` / `homeDirectoryEmptyGroup` 文案与 `empty-state` 语义，不另造文案。

## 架构

- 落点只在 `src/components/home/HomeHostDirectory.tsx` 与 `src/styles/home.css`；不改 store、不加新依赖、不改 `startEntityPointerReorder`。
- tokens 只用 `src/styles/tokens.css` 已有值（`--tw-surface`, `--tw-border`, `--tw-accent-emphasis`, `--tw-font-dense` 等），禁止新增 token 或内联色值。
- 契约锁：`src/lib/chromeContract.test.ts` 与 `src/components/home/HomeHostDirectory.test.ts` 先失败；E2E 更新 `e2e/home-host-directory.spec.ts` 的标题材质断言。

## 设计

- 点击路径不变：Home 图标 → 目录 → 工具栏 New host/New group → 卡片点击打开。
- 分组标题从全宽 muted 条带改为密字号行 + count chip；强调色仅 hover/focus/drop-into。
- 空分组正文改为虚线边 `empty-state` 拖放区，约 56px；主机卡片去玻璃拟态与大阴影，hover 边框换 `--tw-accent-emphasis`，文字保持 `--tw-fg`。

## 任务

1. 失败契约（chromeContract + HomeHostDirectory.test），看到 RED。
2. 实现空分组 drop zone + 标题/卡片平整化。
3. E2E/视觉基线 + `./scripts/run-all-tests.sh` 全绿。

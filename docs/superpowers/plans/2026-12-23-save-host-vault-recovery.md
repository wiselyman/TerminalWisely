# Home 新增主机：保存失败要提示，密码库解不开要能自愈

> **For agentic workers:** 当轮缺陷。先写会失败的回归测试，看到失败，再改代码。计划没写的行为不加。

**缺陷：** 在 Home 新增主机，SSH 已连上，但主机没有保存，界面上也没有任何提示。

**根因（已在用户机器上取证）：**

1. 应用数据目录里的 `vault.key` 丢失（应用代码里没有删除它的路径，属外部删除）。启动时 `secrets::load_or_create` 因找不到密钥而生成了新的随机密钥，旧的 `vault.bin` 用新密钥解不开（AES-GCM `InvalidTag`）。之后每次 `FileVault::open` 都返回 `could not read the secret file`，于是 `load_connections`、`store_connections` 全部失败：读取主机列表、新增、修改、删除主机都不行。这个状态永远不会自己恢复。
2. `ConnectionPanel.handleConnect` 把连接和保存放在同一个 `try` 里，`catch` 里注释写着「错误提示已经弹过」。连接失败时 `notifyConnectError` 确实弹过；但保存失败没有任何提示，被静默吞掉。
3. e2e mock 没有实现 `save_connection`，新增主机并保存这条路径从未被自动化测试走通。
4. 提示只画在底部状态栏 `HostStatsStatusBar` 里的 `StatusBarToasts`，而 Home 按设计不显示状态栏（`app-shell.spec.ts` 断言）。所以 Home 上任何错误提示——包括连接失败——都看不见。只修第 2 条，用户仍然什么都看不到。

## 要保住的旧行为

- SSH 连接失败时仍弹出连接错误提示，表单保留，不保存主机（`notifyConnectError` 不变）。
- 连接成功且保存成功时：表单关闭，主机出现在 Home 目录对应分组，进入该会话（现有 `afterSuccessfulConnect` 不变）。
- 编辑已保存主机的路径与提示不变。
- 密码库能正常解开时，读写行为、文件位置（`vault.key` / `vault.bin`）、文件权限 `0600`、`import_legacy_once` 的一次性导入都不变。
- 启动提示里「已从备份恢复」与「已移除功能数据未能清理」两类提示文案和行为不变。
- 不删除任何用户数据：解不开的密码库只改名留存。
- Home 仍不显示主机状态栏（`.host-stats-statusbar` 数量为 0，`.app-shell` 没有 `has-host-stats-statusbar`）；离开 Home 时提示仍画在状态栏里，不重复出现。

## 架构

| 职责 | 文件 |
|---|---|
| 保存失败提示 | `src/components/ConnectionPanel.tsx`：连接与保存拆成两段；保存出错时用 `pushToast` 显示 `connection:toastSaveHostFailed`，表单保留。文案加在 `src/i18n/locales/{zh-CN,en}/connection.json`。 |
| Home 上能看到提示 | `src/App.tsx`：Home 打开时在右下角渲染同一个 `StatusBarToasts`（外层 `.home-toasts`，固定定位、层级高于对话框遮罩 36000）；不在 Home 时不渲染，提示仍在状态栏。样式放 `src/styles/home.css`，只用已有 `.statusbar-toast*` 样式与 `--tw-*`，先在 `src/lib/chromeContract.test.ts` 加断言。 |
| 密码库自愈 | `src-tauri/src/secrets.rs` 的 `load_or_create`：`vault.bin` 解不开时把它改名为 `vault.bin.unreadable-<毫秒时间戳>`，以空库继续，并按目录记下「已重置」。新增 `take_vault_reset(dir) -> bool`，取一次即清除。 |
| 启动提示 | `src-tauri/src/durable.rs` 的 `take_notice`：先打开主目录的 SSH 密码库（触发自愈），若该目录发生过重置，返回项里追加 `vault-reset`。前端 `src/lib/startupNotice.ts` 把它分成 `vaultReset: true`；`src/App.tsx` 用已有 toast 显示 `shell:secretVaultReset`。 |
| 测试桩 | `src/e2e/tauriCoreMock.ts` 实现 `save_connection`（追加到已保存列表）并提供 `__e2eFailNextSaveConnection()`；`src/e2eBootstrap.ts`、`e2e/tw-e2e.ts` 透传 `failNextSaveConnection`。 |

依赖方向不变：`durable` → `secrets`；`ConnectionPanel` → `sessionStore` / `toastStore`。不加新的存储位置，不把密钥复制到镜像目录。

## 设计

用户路径：Home →「新建主机」→ 填主机、用户名、密码 →「连接」。

- 连接失败：与现在一样，右下角错误提示是连接错误原因，表单留着。
- 连接成功、保存成功：表单关闭，Home 目录出现新主机卡片，进入会话。
- 连接成功、保存失败：右下角错误提示「已连接，但主机没有保存：<原因>」/ "Connected, but the host was not saved: <reason>"，表单留着，输入不丢。
- 密码库解不开：应用启动后右下角错误提示「已保存的密码无法读取，已改为新的密码库；原文件已保留。连接已保存的主机时请重新输入密码。」/ "Saved passwords could not be read, so a new password store was started; the old file was kept. Re-enter passwords when connecting to saved hosts." 主机列表照常显示，新增主机可以保存。

## Tasks

### Task 1: 保存失败要提示

- [ ] 写会失败的测试：`e2e/home-host-directory.spec.ts` 两条——Home 新建主机、连接后新主机卡片出现；`failNextSaveConnection` 后提交，出现「Connected, but the host was not saved」提示且 `.connection-form` 仍可见。
- [ ] 运行：`bash scripts/e2e-playwright.sh e2e/home-host-directory.spec.ts -g "new host"`，看到失败。
- [ ] 改 `ConnectionPanel.tsx` 与两份 `connection.json`，再跑：仍失败（Home 不画提示）。
- [ ] 在 `chromeContract.test.ts` 加 `.home-toasts` 断言（固定在右下、层级高于 `.modal-backdrop`、不写新色值），看到失败；`app-shell.spec.ts` 加断言：Home 上 `.home-toasts` 存在且状态栏仍为 0 个，打开 SSH 标签后 `.home-toasts` 为 0 个。
- [ ] 改 `App.tsx`、`src/styles/home.css`，三层测试通过。

### Task 2: 密码库解不开时自愈并提示

- [ ] 写会失败的测试：`secrets.rs` `unreadable_vault_is_kept_aside_and_a_fresh_one_opens`；`durable.rs` `take_notice_reports_a_reset_vault`；`startupNotice.test.ts` 识别 `vault-reset`。
- [ ] 运行：`cd src-tauri && cargo test unreadable_vault take_notice_reports`、`npm test -- --run src/lib/startupNotice.test.ts`，看到失败。
- [ ] 改 `secrets.rs`、`durable.rs`、`startupNotice.ts`、`App.tsx`、两份 `shell.json`，再跑通过。

### Task 3: 收口

- [ ] 更新 `docs/TEST_MATRIX.md`；`node scripts/check-no-agent-hardcoding.mjs`、`./scripts/run-all-tests.sh` 通过后提交并推送 `main`。

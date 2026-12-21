# SSH 桌面文件夹快捷方式按主机保存

> **For agentic workers:** 当轮缺陷。先写会失败的回归测试，看到失败，再改代码。计划没写的行为不加。

**缺陷：** 文件夹快捷方式在 SSH 桌面上不能永久生效。关掉应用、关掉标签或重连后，同一台主机的桌面上快捷方式不见了。

**根因：** `desktopShortcutStore` 按 `desktopTargetKey(target)` 分桶，SSH 的键是 `ssh:<sessionId>`。`sessionId` 是 Rust `create_ssh` 里每次连接新生成的 `Uuid::new_v4()`，同一台主机每次连接都不同，所以旧快捷方式留在 `localStorage` 里却再也读不到。本机键固定为 `local`，不受影响。现有 e2e 用固定会话 id，没有覆盖到「同一主机、新会话」。

## 要保住的旧行为

- 本机桌面的快捷方式仍存在键 `local` 下，跨重启保留，不出现在任何 SSH 桌面。
- 不同主机（`server_id` 不同）的快捷方式互不可见；本机的也不出现在 SSH 桌面。
- 同一桌面同一路径重复添加仍只有一条；「从桌面移除」只删当前桌面的那一条。
- 单击 SSH 快捷方式仍打开 Files 并进入该文件夹；右键「添加到桌面」「从桌面移除」文案和位置不变。
- 会话里没有 `server_id` 时仍可用：回退到按当前会话保存，行为与现在一致。
- 存储键 `tw.desktop.shortcuts` 与 `{ path, name }` 数据形状不变。

## 架构

| 职责 | 文件 |
|---|---|
| 快捷方式键 | 新建 `src/lib/desktopShortcutKey.ts`：纯函数 `desktopShortcutKey(target, tabs)`，本机返回 `local`；SSH 在 `tabs` 里找到该会话且 `server_id` 非空时返回 `ssh:<server_id>`，否则回退 `ssh:<sessionId>`。再导出 `useDesktopShortcutKey(target)`（订阅 `sessionStore.tabs`）和 `currentDesktopShortcutKey(target)`（事件里读当前 tabs）。 |
| 调用点 | `DesktopIcons.tsx`、`LocalFsPanel.tsx`（打开待开文件夹与添加）、`useFileWiselyTreeMenu.tsx`（Workbench 树添加）改用该键。`LocalDesktopFileManager.tsx` 仍用字面量 `local`。 |
| 数据层 | `desktopShortcutStore.ts` 不改。键由调用方给出，store 不依赖会话。 |
| 测试入口 | `src/e2eBootstrap.ts` 的 `openSshTab` 增加可选会话 id，用来模拟同一主机的新会话；`e2e/tw-e2e.ts` 对应透传。 |

依赖方向：调用点 → `desktopShortcutKey` → `sessionStore`（只读 `tabs`）；store 与会话互不依赖。

旧版本已经按 `ssh:<随机会话 id>` 存下的快捷方式无法判断属于哪台主机，不迁移；用户需要重新添加一次。

## 设计

用户路径：在 SSH 桌面的 Files 或 Workbench 树里对文件夹右键「添加到桌面」，桌面出现图标。关掉应用重开、关闭该主机标签再重新连接同一台主机，进入这台主机的桌面，图标还在，单击仍打开该文件夹。换另一台主机，看不到这个图标。没有新增文案、加载或失败状态。

## Tasks

### Task 1: 按主机稳定键保存

- [ ] **Step 1: 写会失败的测试**
  - `src/lib/desktopShortcutKey.test.ts`：本机为 `local`；同一 `server_id`、不同会话 id 得到同一个键；不同 `server_id` 得到不同键；找不到会话或 `server_id` 为空回退 `ssh:<sessionId>`；`server_id` 前后空白被去掉。
  - `src/lib/desktopShortcutContract.test.ts`：`DesktopIcons`、`LocalFsPanel`、`useFileWiselyTreeMenu` 不再出现 `` `ssh:${sessionId}` `` 或对快捷方式 store 传入 `desktopTargetKey(`，并引用 `desktopShortcutKey`。
  - `e2e/host-desktop.spec.ts`：在会话 A 添加快捷方式，关闭该标签，用不同会话 id、同一 `server_id` 重新打开，图标仍在；再打开 `server_id` 不同的第二台主机，图标不在。
- [ ] **Step 2: 运行，看到失败**
  - `npm test -- --run src/lib/desktopShortcutKey.test.ts src/lib/desktopShortcutContract.test.ts`
  - `bash scripts/e2e-playwright.sh e2e/host-desktop.spec.ts -g "desktop shortcut"`
- [ ] **Step 3: 实现 `desktopShortcutKey.ts`，改三个调用点，给 `openSshTab` 加可选会话 id**
- [ ] **Step 4: 以上测试通过**
- [ ] **Step 5: 更新 `docs/TEST_MATRIX.md` 快捷方式行；`node scripts/check-no-agent-hardcoding.mjs`、`./scripts/run-all-tests.sh` 通过后提交并推送 `main`**

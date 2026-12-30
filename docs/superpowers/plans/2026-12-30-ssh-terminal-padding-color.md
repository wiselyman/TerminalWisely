# SSH 终端内边距与画布同色

> **For agentic workers:** 当轮缺陷。先写会失败的回归测试，看到失败，再改代码。计划没写的行为不加。

**缺陷：** 远程终端内部四周有一圈和画布不同的底色，看起来像多了一层框。

**取证：** 用户截图里，终端画布是 `#14181f`，四周内边距露出 `#1e2430`（`--tw-surface`）或 `#181c24`（`--tw-bg`）。浅色主题下画布是白的，`--tw-bg` 是 `#f1f2f4`，这圈底色更明显。Home 本机终端已经把内边距涂成 `--tw-terminal-bg`；SSH / Desktop 里的 `.terminal-view-inner` 只有 `padding: 8px 12px`，没有背景色。

## 要保住的旧行为

- 终端文字仍与窗格边缘保持现有内边距，不贴边。
- xterm 画布深色仍是 `#14181f`，浅色仍是 `#ffffff`。
- Home 本机终端的内边距和 `--tw-terminal-bg` 不变。
- 连接中的遮罩、拖放高亮、断线横幅不变。
- 终端输入、选区和尺寸适配不变。

## 架构

| 职责 | 文件 |
|---|---|
| 内边距底色 | `src/styles/desktop.css` 的 `.terminal-view-inner`：背景改为已有的 `var(--tw-terminal-bg)`，与 xterm 主题色相同。不新增 token。 |
| 契约 | `src/lib/chromeContract.test.ts` 断言该规则使用 `--tw-terminal-bg`。 |
| 界面 | `e2e/ssh-workspace.spec.ts`：打开 SSH 终端后，内边距容器与 `.xterm` 的计算背景色一致；切到浅色后再比一次。 |

Home 的 `.home-local-terminal` 不改。

## 设计

用户打开已连接主机的终端。文字周围仍有一圈空隙，但这圈空隙和终端画布是同一种底色，看不出另一层框。深色、浅色都如此。没有新的提示文案。

## Tasks

### Task 1: 内边距与画布同色

- [x] 写会失败的测试：`chromeContract.test.ts` 断言 `.terminal-view-inner` 背景是 `var(--tw-terminal-bg)`；`ssh-workspace.spec.ts` 断言深色和浅色下内边距与画布背景一致。
- [x] 运行测试，看到失败。
- [x] 给 `.terminal-view-inner` 加上背景，再跑通过。

### Task 2: 收口

- [x] 更新 `docs/TEST_MATRIX.md`。`node scripts/check-no-agent-hardcoding.mjs` 与 `./scripts/run-all-tests.sh` 通过。

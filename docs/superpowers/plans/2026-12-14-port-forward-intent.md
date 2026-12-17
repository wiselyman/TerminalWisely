# 端口转发意图优先 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 Port Forward 从「方式 / Open here」改成意图白话 + 行内结果卡，让新手和熟手都能更快连上，不抄 Netcatty 向导。

**Architecture:** 后端 `kind` 不动。只改 `PortForwardWindow` 文案与结果卡结构，以及 i18n / chrome / e2e 断言。地址仍由 `connectAddress` 生成。

**Tech Stack:** React、i18next、Vitest、Playwright、现有 DesktopAppWindow 壳。

## Global Constraints

- 不改版本号、不打 tag、不推送，除非用户另说。
- 不引入示意图向导、Continue / Skip、Start all。
- 颜色与控件复用 `--tw-*` 与 28px 高度；复制按钮 `flex: 0 0 auto`。
- 完成前必须看到 `./scripts/run-all-tests.sh` 通过。

---

## 要保住的旧行为

- 本机桌面没有端口转发；SSH Dock 顺序不变。
- 无 `kind` 的旧规则仍是接到本机；默认远程 `127.0.0.1`；local 本机端口跟随服务器端口直到手改。
- 本机监听端口互斥；Held / Busy 两句不同。
- 不自动启动；关窗不停；断开会话释放三种转发。
- Host Browser 临时代理独立；其它窗 1120×760。
- invoke 仍传 `kind: local|remote|dynamic`；`data-testid="port-forward-kind"` 的 value 仍是这三者。

## 架构

- 改 `src/components/desktop/PortForwardWindow.tsx`、`.css`。
- 改 `src/i18n/locales/en/tools.json`、`zh-CN/tools.json`。
- 改 `src/lib/modalChrome.test.ts`、`e2e/host-desktop.spec.ts`、`docs/TEST_MATRIX.md`。
- 不改 `src-tauri`、`portForwardRules`、`portForwardAddress`（除非测试需要读新 i18n 键）。

## 设计

见 [docs/superpowers/specs/2026-12-14-port-forward-intent-design.md](../specs/2026-12-14-port-forward-intent-design.md)。

---

### Task 1: i18n 意图与结果卡文案

**Files:**
- Modify: `src/i18n/locales/en/tools.json`
- Modify: `src/i18n/locales/zh-CN/tools.json`
- Modify: `src/lib/modalChrome.test.ts`

**Interfaces:**
- Produces: `portForward.goal`, `goalLocal`, `goalRemote`, `goalDynamic`, `hintLocal`, `hintRemote`, `hintDynamic`, `emptyHint`, `loopbackOnly`；可保留旧 `kind*` 键或改为同文案以免漏引用。

- [ ] **Step 1: Write the failing test**

在 `modalChrome.test.ts` 的 port-forward 断言中要求：

```ts
expect(zh["portForward.goalLocal"]).toBe("用服务器上的服务");
expect(en["portForward.goalLocal"]).toBe("Use a service on the server");
expect(zh["portForward.hintLocal"]).toBe("在本机客户端里填写");
expect(en["portForward.emptyHint"]).toContain("copy");
expect(windowSource).not.toContain("Open here");
expect(windowSource).not.toContain("Skip wizard");
```

- [ ] **Step 2: Run test — expect FAIL**

```bash
npx vitest run src/lib/modalChrome.test.ts --reporter=dot
```

- [ ] **Step 3: Add i18n keys (and update modalChrome expectations for column labels if needed)**

按 spec 写入 en/zh；界面将改用 `goal*` / `hint*`。旧 `kindLocal` 等可同步改成同句，避免其它地方读到 Open here。

- [ ] **Step 4: Run test — expect PASS**

```bash
npx vitest run src/lib/modalChrome.test.ts --reporter=dot
```

- [ ] **Step 5: Commit**（仅当用户要求提交时）

---

### Task 2: PortForwardWindow 意图列 + 行内结果卡

**Files:**
- Modify: `src/components/desktop/PortForwardWindow.tsx`
- Modify: `src/components/desktop/PortForwardWindow.css`
- Modify: `src/lib/modalChrome.test.ts`（preferredFrame 高度若改为 280）

**Interfaces:**
- Consumes: `connectAddress`, i18n `goal*` / `hint*`
- Produces: 结果卡含 address + hint + copy；`remote` 行显示 `loopbackOnly`；空表显示 `emptyHint`

- [ ] **Step 1: Write / extend failing chrome assertions**

```ts
expect(windowSource).toContain("portForward.goal");
expect(windowSource).toContain("portForward.hintLocal");
expect(windowSource).toContain("portForward.emptyHint");
expect(windowSource).toContain("preferredFrame={{ width: 640, height: 280 }}");
```

- [ ] **Step 2: Run — expect FAIL**（若高度或键尚未改）

- [ ] **Step 3: Implement UI**

- 列标题 `t("portForward.goal")`
- select options 用 `goalLocal|goalRemote|goalDynamic`
- 监听中结果卡：主地址 + `hint*` 副文案 + 复制
- `remote` 端口旁 `loopbackOnly`
- 无行时表格下或 wrap 内显示 `emptyHint`
- preferredFrame 640×280

- [ ] **Step 4: Run modalChrome + portForward unit tests — PASS**

```bash
npx vitest run src/lib/modalChrome.test.ts src/lib/portForwardAddress.test.ts src/lib/portForwardRules.test.ts --reporter=dot
```

- [ ] **Step 5: Commit**（仅当用户要求）

---

### Task 3: Playwright + 全量测试

**Files:**
- Modify: `e2e/host-desktop.spec.ts`
- Modify: `docs/TEST_MATRIX.md`

- [ ] **Step 1: Extend e2e**

在现有 port forward 用例中：

```ts
await expect(row.getByTestId("port-forward-kind")).toHaveValue("local");
// after start:
await expect(page.getByTestId("port-forward-address")).toContainText("127.0.0.1:3306");
await expect(page.getByTestId("port-forward-hint")).toBeVisible();
```

窗口高度断言放宽到 `< 320`（若 280 首选）。

- [ ] **Step 2: Run targeted e2e**

```bash
npm run test:e2e -- e2e/host-desktop.spec.ts -g "port forward"
```

- [ ] **Step 3: Update TEST_MATRIX 一行说明意图文案**

- [ ] **Step 4: Full suite**

```bash
./scripts/run-all-tests.sh
```

看到 PASSED 才算完成。

- [ ] **Step 5: Commit**（仅当用户要求）

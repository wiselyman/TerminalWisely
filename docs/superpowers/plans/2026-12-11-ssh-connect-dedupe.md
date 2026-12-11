# SSH 主机卡片防连点多开

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 连接已保存主机时，连点/双击不会再开出 `host`、`host (1)`、`host (2)` 一串标签；进行中的连接被再次点击时只聚焦已有 connecting 标签。

**Architecture:** 在纯函数里决定「聚焦已有 connecting」还是「真正 connect」；`sessionStore.connectSaved` 入口先查同 `server_id` 的 connecting 标签并复用；同 `savedId` 的并发调用共用一次 in-flight Promise。已就绪的会话仍可再点开新会话（保留多会话能力）。

**Tech Stack:** TypeScript、Zustand `sessionStore`、Vitest、Playwright Home host card。

## Global Constraints

- 不做任务特判硬编码；用通用 `server_id` / `savedId` 去重。
- 计划外行为不加；完成后跑 `./scripts/run-all-tests.sh`。
- UI 仍走现有 Home host card / ConnectionPanel，不新开皮肤。

## 要保住的旧行为

- 单击已保存主机仍会发起 SSH 连接；Home 卡片点击后仍进入 host desktop（`openDesktop`）。
- 连接失败时仍可再点；密码缺失仍弹出密码框。
- 第一次连接已 `ready` 后，再点同一主机仍可主动开第二个会话（多终端场景）。
- 侧栏 Hosts 与 Home 共用同一 `handleSavedConnect` / `connectSaved` 路径。

## 架构

| 落点 | 职责 |
|------|------|
| `src/lib/savedHostOpen.ts`（新） | `decideSavedHostOpen(tabs, serverKey)` → `focus` \| `connect` |
| `src/lib/savedHostOpen.test.ts` | 纯函数契约 |
| `src/stores/sessionStore.ts` | `connectSaved`：聚焦 connecting；`savedId` in-flight 去重 |
| `src/components/ConnectionPanel.tsx` | `handleSavedConnect` 先 decide，再 focus / connect；改掉「每次必新开」注释 |
| `e2e/ssh-connection-ui.spec.ts` / `e2e/home-host-directory.spec.ts` | 双击/连点只触发一次 connect |

## 设计

1. 用户点主机卡 → 若已有同 `user@host:port` 且状态为 connecting 的标签：切到该标签，不 invoke。
2. 否则照常 `connectSaved`；若同 `savedId` 已有未完成的 connect Promise：复用该 Promise，不再 `addConnectingTab`。
3. 连接成功后标签标题仍用 `uniqueTabTitle`；仅在允许新开时才出现 `(1)`。
4. 悬停/点击路径与文案不变；无新对话框。

## 编码

### Task 1: 纯函数决策

- [x] 写失败测试：connecting 同 server → focus；无 matching → connect；ready 同 server → connect（允许多会话）。
- [x] 实现 `decideSavedHostOpen`。
- [x] Vitest 绿。

### Task 2: store 接线

- [x] 失败测试或契约：`connectSaved` 在已有 connecting 同 server_id 时不二次 invoke（可用 store 单测或扩展现有 vitest）。
- [x] `connectSaved` 入口用 decide + in-flight Map + 短冷却。
- [x] 相关测试绿。

### Task 3: UI / E2E

- [x] `handleSavedConnect` 调用 decide；focus 时 `setActiveTab`。
- [x] E2E：Home 主机卡双击后 `getCreateSshCallCount` 只增 1、SSH 标签只有一个对应标题。
- [x] `./scripts/run-all-tests.sh` 通过。

# 确认任务必须真正落盘并可加载 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 点「确认这条任务」后任务必须写进当前工程并出现在 localStorage；下一次发送元数据必须带上这些任务。工程对话框「保存并绑定」不得冲掉已确认任务。projectId 为空时落到当前绑定工程。确认失败时确认条不消失。

**Architecture:** `confirmProposal` 解析目标工程、写入、读回校验。对话框保存只更新卡片字段，任务以 store 为准。`boundOperationProjectMetadata` 已读 bound 工程，补测试锁住加载。

**Tech Stack:** `operationProjectStore.ts`、`OperationProjectDialog.tsx`、vitest、i18n

## Global Constraints

- 不把密码写入 JSON。
- 对话框仍是 Modal + connection-form；技能点仍用 `modal-hint`。
- 侧栏仍无任务列表。

---

## 要保住的旧行为

- 绑定工程卡片仍用「保存并绑定」。
- 确认条仍是「确认这条任务 / 先不保存」。
- 未绑定且对不上工程时，不能假装已保存。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProjectStore.ts` | 确认写入并读回；对话框不得清空 tasks |
| `OperationProjectDialog.tsx` | 保存卡片时保留 store 里的 tasks；始终列出技能点（可为空） |
| 测试 | 空 projectId、冲掉、元数据加载 |

## 设计

确认成功：确认条消失，再打开工程对话框能看到那句已确认说法。确认失败：确认条仍在。保存并绑定只改名称/地址，不删技能点。

---

## 任务

### Task 1: 确认真正写入，发送能加载，对话框不冲掉

- [x] 测试：空 projectId 写到绑定工程；对不上工程时 pending 仍在；保存卡片后 tasks 仍在；`boundOperationProjectMetadata` 含已确认任务。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。

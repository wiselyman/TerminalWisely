# 技能点可回放、可删除 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 没有可执行步骤的技能点标明还不能回放；列表可删除；步骤用 connection-form 字段展示，不再用灰色小字。确认时规范化步骤、拒绝空步骤、同说法覆盖。

**Architecture:** `normalizeTaskSteps` 把模型常用键收成 open/fill/click。Sidecar propose 同样规范化。对话框每条技能用 `saved-item` + 只读 input + `saved-item-delete`。

**Tech Stack:** `operationProject.ts`、`loader.py`、`operationProjectStore.ts`、`OperationSkillDialog.tsx`

## Global Constraints

- 不为单个站点写特判。规范化只映射本工具的步骤字段。
- 对话框仍是 Modal + connection-form，动作在右下角。删除复用 `saved-item-delete`。
- 不新开颜色或字号。侧栏仍无 `operation-project-task-list`。
- 步骤不写密钥。

---

## 要保住的旧行为

- 有 click/fill/open 的已确认任务仍可回放。
- 页签图标仍打开技能点对话框。
- 点 × 仍关闭页签。工程卡片仍不含技能点堆砌。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProject.ts` | `normalizeTaskSteps`；描述与可执行都走规范化 |
| `loader.py` / `loop.py` | propose 规范化，空步骤拒绝 |
| `operationProjectStore.ts` | 确认拒绝空步骤；同说法覆盖；`removeTask` |
| `OperationSkillDialog.tsx` | saved-item 标题、只读步骤字段、删除 |
| 测试 / i18n / TEST_MATRIX | 对应断言 |

## 设计

没有步骤：提示「还不能回放」。有步骤：说法用 `saved-item` 标题，每步一条只读 input（打开/填写/点击）。右侧垃圾桶删除。右下角关闭。

---

## 任务

### Task 1: 规范化、删除、表单样式

- [x] 测试：别名步骤能描述且可执行；确认空步骤失败；同说法覆盖；删除；对话框用 readonly input。
- [x] 实现。
- [x] `./scripts/run-all-tests.sh` 通过。

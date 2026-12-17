# 确认可见且相近说法回放 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 走通后确认条写明「确认这条任务」；用户再说相近说法时走已确认任务回放，不再只认整句包含。

**Architecture:** 确认条 `saved-item-text` 主行用确认文案，次行才是说法。`phraseHeardInUserText`：整句包含，或较短句是较长句的子序列且够长。sidecar `match_runnable_tasks` 同一规则。不点名站点。

**Tech Stack:** vitest `operationProject` / `chromeContract`；pytest `test_operation_project`；`AiEngineerPanel.tsx`。

## Global Constraints

- 不为「登录」写特判。不用 `.form-row` 长按钮。
- 唯一匹配仍自动回放。

---

## 要保住的旧行为

- 「请查是否在线 SN-9」仍只命中「查是否在线」，不命中「查库存」。
- 勾确认仍写入当前项目；× 仍关掉确认条。
- 确认条仍在聊天记录和输入框之间。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProject.ts` / `loader.py` | `phraseHeardInUserText` |
| `AiEngineerPanel.tsx` | 确认条主行「确认这条任务」，次行说法 |
| 测试 | 相近说法命中；确认条可见文案 |

## 设计

确认条左侧两行：第一行「确认这条任务」，第二行是说法。右侧仍是 × 和勾。下次用户说与已确认说法相近、且只有一条命中时，聊天里是 `operation_task_run`，不再逐步 `home_browser_*`。

---

## 任务

### Task 1: 可见确认 + 相近说法匹配

- [x] 测试：已确认「…登录这个系统」能被「…登录系统」命中；「查库存」仍不命中查在线。
- [x] 测试：确认条渲染 `confirmTask` 文案，不只放在 aria-label。
- [x] 实现。
- [x] 更新 TEST_MATRIX。
- [x] `./scripts/run-all-tests.sh` 通过。

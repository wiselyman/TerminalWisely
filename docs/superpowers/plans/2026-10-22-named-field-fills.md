# 按当前话点名的字段填写 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一条查询技能能按用户这句话里点到的页面字段分别填值；没点名的框跳过；多个条件就填多格。不为某个字段名写分支。

**Architecture:** `fieldValueFromUserText(userText, fieldLabel)` 用字段可见标签（及标签里的字母数字核）在用户话里找随后的值。回放 fill 步：若这句话点名了任一已保存字段，只填被点名的格；否则仍用原来的单一 objectValue。每次 click 前，把当前页上带标签的输入框也按同一规则填一遍，这样训练时不必把所有筛选项都走一遍。sidecar 把本轮用户原文随 `operation_task_run` 交给宿主。

**Tech Stack:** vitest `operationProject` / `operationTaskReplay`；pytest `test_operation_project`。

## Global Constraints

- 不点名 SN、KKS、告警或任何站点字段。
- 不把密钥写入步骤。
- 唯一匹配仍自动回放。

---

## 要保住的旧行为

- 「请查是否在线 SN-9」相对「查是否在线」、字段「编号」仍把 `SN-9` 填进该格。
- 登录句中的 `admin` 仍填账号和密码。
- 空 objectValue 且该格未被点名则 fill 仍 skipped。
- 按钮始终找不到时仍 `button not found`。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProject.ts` / `loader.py` | `fieldValueFromUserText`；点名判定 |
| `operationTaskReplay.ts` | fill 用逐格值；click 前按页上标签填被点名的格 |
| `toolBridge.ts` / `loop.py` | 传入 `user_text` |
| 测试 | 两格不同值；未点名跳过；SN-9 旧路径 |

## 设计

用户先走通一次：打开数字化监控 → 打开筛选 → 点查询/应用，确认成一条技能（说法如「在数字化监控里查」）。步骤里有进页和按钮即可，不必为每个筛选项各存一条。

之后说「按某字段查某某」「按字段甲 A 且字段乙 B 查」。回放进该页、打开筛选后，只给这句话里出现的字段填对应值，再点应用。字段名以页面上输入框旁边的字为准。

---

## 任务

### Task 1: 点名字段分别填，未点名跳过

- [x] 测试：用户话点了两个字段名并带两个值 → 两格各填各的；第三个字段 skipped。
- [x] 测试：话里没有字段名、只有 leftover `SN-9` → 已保存的「编号」仍填 `SN-9`。
- [x] 测试：click 前会向页上标签要列表，并对被点名的标签发出 fill。
- [x] 实现最少代码。
- [x] 更新 TEST_MATRIX。
- [x] `./scripts/run-all-tests.sh` 通过。

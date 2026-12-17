# 回放点登录要真正提交 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 已确认登录任务回放填完账号密码后，要点到真正的登录按钮并触发页面提交，不能点到标题「登录」后就当成功结束。

**Architecture:** `taskStepScript` 的 click 优先匹配可点控件（button / a / role=button / submit），并优先整段文字相等；点击发完整鼠标事件。fill 用原生 value setter + InputEvent。wait 仍对 `not found` 重试。不为某个站点写文案。

**Tech Stack:** Vitest jsdom；`operationTaskReplay.ts`。

## Global Constraints

- 不点名站点；不写密钥进步骤。
- 唯一匹配仍自动回放。

---

## 要保住的旧行为

- 页面上始终没有可点目标时仍 `button not found`。
- 标签旁无 name 输入框仍能填。
- 晚出现的按钮仍重试后点到。
- 空 objectValue 的 fill 仍 skipped。

## 架构

| 文件 | 职责 |
|---|---|
| `operationTaskReplay.ts` | click 选可点目标；MouseEvent；fill InputEvent |
| `operationTaskReplay.dom.test.ts` | 标题和按钮都叫「登录」时点的是 button；点后可挂 click 监听 |

## 设计

用户再发同一句。工作面仍填账号密码，然后点蓝色登录按钮。若页面跳转或出现已保存的成功文案，回放才算完；聊天里不再在只填了表、没点到按钮时用说法冒充完成。

---

## 任务

### Task 1: click 选按钮并触发提交

- [x] jsdom：页面有 h1「登录」和 button「登录」时，click 触发的是 button 的 click 监听。
- [x] jsdom：fill 后 input 仍有值（InputEvent 路径）。
- [x] jsdom/unit：click 后 wait 在页面未变且文案原先就有时不判成功。
- [x] 实现最少代码。
- [x] 更新 TEST_MATRIX。
- [x] `./scripts/run-all-tests.sh` 通过。

# 任务回放等页面就绪 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 已确认任务在新对话里按同一说法回放时，等页面出现可点目标再点；说法里自带的填写值要填进输入框，不再报 `button not found` 或交空表。

**Architecture:** 回放仍走宿主 `operation_task_run` → `replayOperationSteps`。`open` 之后对 fill/click/wait 的 `evalJson` 在目标缺失时重试，直到超时。`objectValueFromUserText` 在去掉说法后没有剩余词时，从整句取出拉丁/数字/引号词作为填写值。查找脚本与 snapshot 一样看 `value`/`textContent`，空白折叠后匹配。不点名站点。

**Tech Stack:** Vitest `operationTaskReplay` / `operationProject`；pytest `test_operation_project`；`loader.py` 与前端同一套取值。

## Global Constraints

- 不把密钥写入已确认步骤 JSON。
- 不为某个登录页写选择器或文案白名单。
- 唯一匹配仍自动 `operation_task_run`。
- UI 壳不改。

---

## 要保住的旧行为

- 按钮始终找不到时，回放仍以 `button not found` 失败，且不继续后面的 read。
- 含 wait 的任务、shell、show_file 回放仍成功。
- 空 objectValue 的 fill 脚本仍 `skipped`，不把输入框写成空串。
- 「请查是否在线 SN-9」相对说法「查是否在线」的 objectValue 仍是 `SN-9`。
- 未匹配说法仍可 `home_browser_*` 探查。

## 架构

| 文件 | 职责 |
|---|---|
| `src/lib/aiEngineer/operationTaskReplay.ts` | `evalJson` 对 `not found` 重试；查找脚本认 `value`/折叠空白；步骤先 `normalizeTaskSteps` |
| `src/lib/aiEngineer/operationProject.ts` | `objectValueFromUserText`：说法外无剩余词时取整句里的填写词 |
| `agent-sidecar/app/projects/loader.py` | 同一套 `object_value_from_user_text` |
| 测试 | 晚出现的按钮最终点到；说法内嵌 `admin` 能取出 |

`toolBridge` 继续把 `operation_task_run` 交给 `replayOperationSteps`，不在桥里写站点逻辑。

## 设计

用户保存任务后新开聊天，再发同一句（例如说法里写着账号密码）。聊天仍立刻 `operation_task_run`。工作面先打开系统地址，等到页面上出现已保存的字段或按钮再填再点。失败文案仍是步骤脚本返回的 `button not found` / `field not found`，不新造提示条。

---

## 任务

### Task 1: 回放等目标出现，并从说法取出填写值

- [x] 测试：`open` 后前几次 click 报 `button not found`，之后成功，整段回放 `ok`。
- [x] 测试：查找脚本含 `el.value` 且折叠空白。
- [x] 测试：用户原文等于说法且句中有 `admin` 时，`objectValueFromUserText` / `object_value_from_user_text` 为 `admin`；「请查是否在线 SN-9」仍为 `SN-9`。
- [x] 实现最少代码。
- [x] 更新 `docs/TEST_MATRIX.md` 该行：新对话回放等页面、说法内嵌值可填。
- [x] `./scripts/run-all-tests.sh` 通过。

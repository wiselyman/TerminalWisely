# 回放填入无障碍名输入框 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 已确认任务回放时，能把填写值写入「旁边写着标签、输入框本身没有名字」的表单项；标签对不上时按页面上可填控件的顺序填，不再报 `field not found`。

**Architecture:** `taskStepScript` 找到标签文字后，在同一块里取最近的 `input/textarea`。找不到标签则用当前 fill 步序号对应文档里第 N 个可见可填控件。`evalHomeBrowserJson` 先保证本机浏览面可见，并带上当前 `tabId`。不为某个登录页写文案。

**Tech Stack:** Vitest jsdom 执行回放脚本；`operationTaskReplay`；`toolBridge` eval 参数。

## Global Constraints

- 不把密钥写入步骤。
- 不点名站点、不写「账号」「密码」白名单。
- 唯一匹配仍自动回放。

---

## 要保住的旧行为

- 按钮始终找不到时仍 `button not found`，不继续 read。
- 空 objectValue 的 fill 仍 skipped。
- 晚出现的按钮仍重试后点到。
- 说法内嵌填写值仍能取出。
- 含 wait 的 shell / show_file 回放仍成功。

## 架构

| 文件 | 职责 |
|---|---|
| `operationTaskReplay.ts` | 标签旁最近输入框；fill 序号兜底；原生 value setter |
| `toolBridge.ts` | eval 前 `ensureLocalBrowserSurface`，invoke 带 `tabId` |
| `operationTaskReplay.dom.test.ts` | jsdom 里用无 name 的输入框跑脚本 |
| `toolBridge.homeBrowser.test.ts` | eval 请求带当前 tab |

## 设计

用户新开聊天再发同一句。工作面仍打开系统地址。回放按保存的步骤填：看见标签就填它旁边的框；标签对不上就按从上到下的输入框顺序填。填完再点保存的按钮。失败文案仍是 `field not found` / `button not found`。

---

## 任务

### Task 1: 无名字输入框可填，eval 打到当前页签

- [x] jsdom：`账号` 在 generic 里、旁边 unlabeled input，fill 后 input.value 为填写值。
- [x] jsdom：fieldLabel 对不上时，fillIndex 0/1 分别填两个空框。
- [x] eval invoke 带 `activeTabId`。
- [x] 实现最少代码。
- [x] 更新 TEST_MATRIX。
- [x] `./scripts/run-all-tests.sh` 通过。

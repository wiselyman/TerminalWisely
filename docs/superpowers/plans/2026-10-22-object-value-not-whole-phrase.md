# 相近说法填写值不要整句 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 相近说法命中已确认任务时，填写值取句中的账号类词（如 admin），不要把整句用户话写进输入框。

**Architecture:** `objectValueFromUserText` / `object_value_from_user_text`：只有从用户话里真正抠掉说法后剩下的短词才当填写值；抠不掉或剩下的仍是整句时，改从句中取拉丁/数字/引号词。

**Tech Stack:** vitest `operationProject`；pytest `test_operation_project`。

## Global Constraints

- 不为「登录」「admin」写白名单。
- 相近说法仍命中任务。

---

## 要保住的旧行为

- 「请查是否在线 SN-9」相对「查是否在线」仍是 `SN-9`。
- 用户话等于说法且句中有 `admin` 时仍是 `admin`。
- 相近说法仍命中已确认任务。

## 架构

| 文件 | 职责 |
|---|---|
| `operationProject.ts` / `loader.py` | 整句剩余不当地 objectValue |
| 测试 | 相近说法 → `admin`，不是整句 |

## 设计

用户再说「用账号密码都是admin登录系统」。回放打开登录页，账号和密码填 `admin`，再点登录。不会把整句指令写进表单。

---

## 任务

### Task 1: 相近说法取嵌入填写值

- [x] 测试：说法「…登录这个系统」、用户「…登录系统」→ objectValue 为 `admin`。
- [x] 测试：原有 SN-9 / 整句内嵌 admin 仍通过。
- [x] 实现前后端同一规则。
- [x] 更新 TEST_MATRIX。
- [x] `./scripts/run-all-tests.sh` 通过。

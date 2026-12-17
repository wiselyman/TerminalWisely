# 项目对话框只编一条 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 项目对话框只显示一张表单，不再在同一块里叠三种新建和已有项目列表。

**Architecture:** 侧栏是目录。加号 `openCreate`，铅笔 `openEdit`。对话框复用 `Modal` + `connection-form`，类型用已有下拉。

**Tech Stack:** React、Zustand、Vitest、Playwright。

## 要保住的旧行为

- 侧栏仍列项目；点行绑定；悬停编辑/删除。
- 标题栏加号仍是新建项目。
- 网页要名称+地址；运维要名称；文件区要名称+根目录。
- 绑定后工作面仍按类型。

## 架构

- `operationProjectStore`：`openCreate` / `openEdit` / 关闭。
- `OperationProjectDialog`：只有当前草稿的表单。

## 设计

- 加号：标题「新建项目」，类型下拉默认网页系统，直接填名称。
- 铅笔或聊天「项目」且已绑定：标题「项目」，编辑这一条。
- 没有「新建网页系统 / 本机运维 / 文件区」并排按钮，没有对话框里的项目清单和「已绑定」。
- 动作仍在右下角：删除（仅编辑已有）、取消、保存并绑定。

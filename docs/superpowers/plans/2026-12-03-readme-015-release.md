# README 重写与 0.1.5 发布

> **For agentic workers:** 按任务实现；每项先失败测试再改。

**Goal:** 用三大卖点重写 README（AI / 桌面化远程 Linux / Workbench），换上新截图，精简格式列表，提交并发布 v0.1.5。

**Architecture:** 文档与截图落在 `README.md` / `README.zh-CN.md` / `docs/images/v015-*`；发版文案已有 Soft Neutral / Cool Graphite 约束，smoke 同步改成断言三大卖点结构。产品源码与版本号的未提交 0.1.5 改动一并收口。

**Tech Stack:** Markdown、现有 smoke checklist、GitHub Release tag `v0.1.5`。

## 要保住的旧行为

- `releases/latest` 动态链接仍存在。
- 0.1.5 发版说明仍描述 Soft Neutral / Cool Graphite / FileWisely / 磨砂。
- Home Dock 不声称带 Files/Processes/Browser；SSH Desktop Dock 仍可含它们。
- 用户可见文件台标签仍是 Workbench / 工作台。

## 架构

- 新截图：`docs/images/v015-01-hosts.png`、`v015-02-workbench-edit.jpg`、`v015-03-workbench-preview.jpg`、`v015-04-desktop.jpg`。
- Smoke：`docs.*.home-desktop-apps` 改为三大卖点与新图路径断言。
- 版本：`package.json` / Cargo / tauri / CHANGELOG / RELEASE_NOTES / `release-notes/v0.1.5.md` 对齐 0.1.5。

## 设计

- Hero：一句话定位 + 三大卖点列表。
- 图序：主机目录 → 远程桌面 → Workbench 编辑 → Workbench 预览；AI 段保留模型/Agent 选择器图。
- Workbench 格式：编辑（文本 / Markdown / 常见源码）+ 预览（PDF / 图片 / Office）；不列长语言表。

## Tasks

1. Smoke 会失败断言（三大卖点 + v015 截图）→ 见失败 → 拷图 + 重写 README 双语 → smoke 过。
2. 确认发版文档与版本号齐 → 全量测试 → commit → tag `v0.1.5` → push。

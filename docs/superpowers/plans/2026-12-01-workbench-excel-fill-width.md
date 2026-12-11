# Workbench Excel 铺满右侧

**Goal:** Excel 预览在普通窗与最大化下都横向铺满内容区，不再右侧留一条空带。

## 要保住的旧行为

- 仍用 `@js-preview/excel`；切 tab destroy；阅读进度键不变。
- 不把 sheet 表 `min-width:100%` 强加到自定义 table 路径（既有 officePackage 断言仍成立）。

## 架构

- [`officeRender.ts`](src/lib/officeRender.ts)：`refit` 按 host 实测宽高写 `.vue-office-excel` 尺寸并 `reRender`（库默认 `clientWidth||1200`，宽屏会留空）。
- [`FileWiselyWindow.css`](src/components/desktop/FileWiselyWindow.css)：sheet / vue-office-excel / x-spreadsheet 宽度链 100%。

## 设计

- 非全屏与全屏：表格视口贴齐内容区右缘；可继续横向滚动看更多列。

## 任务

1. [x] 失败 CSS/源码契约。
2. [x] 实现 refit + CSS。
3. [x] 单测通过。
4. [x] 根因补强：`sheet.reload`（不只 `reRender`）+ 按视口补 `cols.len` + reading-memory 铺满 sheet-frame。

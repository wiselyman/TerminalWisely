# 外层产品名恢复 TerminalWisely

## 要保住的旧行为

- 应用内文件工作台文案仍是 Workbench / 工作台（`desktop.appFileWisely`、`editor.openWith`、欢迎页 `productName`）。
- 内部 `appId: "filewisely"`、testid、模块路径不改。
- macOS `bundle.macOS.bundleName`、Linux `.desktop` Exec/Icon、Cargo `default-run` 继续是 TerminalWisely。

## 架构

| 落点 | 改动 |
|------|------|
| `package.json` `productName` | `FileWisely` → `TerminalWisely` |
| `src-tauri/tauri.conf.json` `productName` + 主窗 `title` | 同上（GitHub 产物名、系统文件对话框归属应用名） |
| `scripts/smoke-product-checklist.mjs` | 外层名断言改为 TerminalWisely；内层 Workbench 不变 |
| 可选 `src/lib/productBrandContract.test.ts` | 同上契约，防回归 |

## 设计

- 用户在 GitHub Release / 安装包 / 系统「打开方式」里看到 **TerminalWisely**。
- 桌面 Dock 里的文件应用仍叫 **Workbench / 工作台**，不是 FileWisely，也不是把整个产品改名成 Workbench。

## 编码

- [x] 失败 smoke：`productName` / 窗口 title 必须是 TerminalWisely。
- [x] 改配置；smoke 绿。
- [x] `./scripts/run-all-tests.sh` 通过。

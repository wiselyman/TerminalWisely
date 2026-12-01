# CI/Release 失败修复（0.1.4）

**Goal:** 修掉 v0.1.4 的 macOS OOM、Linux EditorWisely E2E、并尽量改善 Windows ARM NSIS 打包。

## 要保住的旧行为

- 本地 `npm run build` 与全量测试仍可通过。
- Dock 标签仍是 Workbench / 工作台。
- 发布流程仍打 `v0.1.4`（失败后重推同 tag）。

## 架构

- macOS：`vite build` 因 `fileTypeIconData.json`（~1.7MB SVG）堆内存爆；在 CI/Release 与 `package.json` build 提高 `NODE_OPTIONS`。
- Linux E2E：`Meta+A` 在 Linux 不能全选 → 改为 `ControlOrMeta+A`。
- Windows ARM：`nsis-3.11.zip` hash mismatch 多为瞬时下载损坏（x86_64 同批已成功）；重跑 Release 即可，不为此加特判。

## 设计

- 用户无界面变化；只修 CI 与选择全选快捷键测试。

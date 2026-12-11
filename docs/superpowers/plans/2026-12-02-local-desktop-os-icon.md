# Local Desktop 标签按本机系统显示图标

## 要保住的旧行为

- Local Desktop 仍是 SSH 标签前首个标签、不可关闭；点击仍 `openDesktopTarget({kind:"local"})`，且不创建 SSH 会话。
- SSH 标签仍按 `resolveSessionOsProfile` 的 `ServerOsIcon` 显示各自系统图标；Home 按钮与关闭按钮语义不变。
- 深浅主题下品牌图标填充色仍走 `iconFillForTheme`，标签尺寸仍为 16，与 SSH 标签一致。

## 架构

- 落点：`src/lib/hostOs.ts` 新增 `localOsId()`（由 `navigator.userAgent/platform` 判 macos/windows/linux）；`src/App.tsx` 从 `SystemInfoIcon` 换成已有的 `ServerOsIcon`，参数 `osId` 来自 `localOsId()`。
- 分组图标表直接复用 `src/lib/osLogos.ts` 的 `siApple` / `siWindows` / `siLinux`，不另开映射。
- 契约锁：更新 `src/App.homeTab.test.ts` 与新增 `src/lib/hostOs.test.ts` 先失败。

## 设计

- 点击路径不变：Home → Local Desktop（首标签）→ 桌面工作台。
- 图标区域：`tab.kind desktop-tab-icon` 内渲染 16px 品牌图标，`aria/title` 用系统名；文字与活动曲线不变同事机无差异。

## 任务

1. 失败契约（App.homeTab + hostOs），看到 RED。
2. 实现 `localOsId()` 并替换 Local 标签图标。
3. E2E/视觉基线 + `./scripts/run-all-tests.sh` 全绿。

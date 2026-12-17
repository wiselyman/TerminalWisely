# 切到主页时收起 Host Browser 原生层

**Goal:** 从 SSH 主机页签点「主页」时，该主机的 Host Browser 原生 webview 立即隐藏，不再盖在主页目录上。

## 要保住的旧行为

- 主机之间切页签仍走 `restoreHostWorkspace`，只收起当前主机的浏览器层，不 `hide_all`、不销毁 webview（切回来仍是热的）。
- 主页的主机目录、本机桌面照常显示。
- 从主页回到该主机后，浏览器窗口可按 `captureHostWorkspace` 记下的桌面状态恢复。
- 没有打开浏览器时点主页不报错、不多发 invoke。

## 架构

- `hostWorkspaceMemory.ts`：导出 `parkBrowserOverlays`（已有内部同名函数），沿用 `useBrowserStore.park()`。
- `sessionStore.activateHome`：在 `captureHostWorkspace(prev)` 之后、切走前调用它。
- 依赖方向不变：sessionStore → hostWorkspaceMemory → browserStore。

## 设计

- 点击路径：SSH 页签（浏览器窗口开着）→ 点主页图标 → 原生页面层立刻消失，只剩主页内容。
- 无新文案、无新界面。

## 测试

- 会失败：Vitest——`activateHome()` 在存在上一个活动页签时会调用 `parkBrowserOverlays`。
- `./scripts/run-all-tests.sh` 通过。真机 WKWebView 遮盖未自动化。

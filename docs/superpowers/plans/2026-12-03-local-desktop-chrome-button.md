# Local Desktop 改为与 Home 同风格的固定按钮

## 要保住的旧行为

- 点击仍打开本机 Desktop（`activateHome` + `openDesktopTarget({kind:"local"})`），不创建 SSH。
- Home 按钮仍打开主机目录；SSH Host 仍是可关闭页签。
- 本机入口仍显示本机 OS 图标（`ServerOsIcon` + `localOsId()`）。

## 架构

- [`src/App.tsx`](src/App.tsx)：去掉 Local 的 `.tab` 渲染，改为 `chrome-home-button`（与 Home 同级）。
- `data-testid` 改为 `local-desktop-button`；契约与 E2E 同步。
- 不拆 `managedEntityStore` 本轮（仍可保留内部 local id）；UI 不再把它当页签。

## 设计

标题栏：`[Home 图标] [本机 OS 图标] | SSH 页签…`。本机与 Home 一样是圆角图标按钮，无页签曲线、无关闭。
